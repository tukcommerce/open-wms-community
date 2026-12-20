import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchProfileById, isSchemaGapError, selectProfiles } from "@/lib/hydrate";
import { POINTS, type MissionState } from "@/lib/points";
import { getAdminClient } from "@/lib/supabase/public";
import type { Profile } from "@/lib/types";

export { POINTS };
export type { MissionState };

/* ------------------------------------------------------------------ */
/*  찐팬 성장 루프 — 점수 규칙 · 성공 인증 · 해결 채택 · 첫 3일 미션    */
/*  (업그레이드 SQL 실행 전에는 조용히 아무 일도 하지 않고 실패합니다)   */
/* ------------------------------------------------------------------ */

export interface GrowthDelta {
  points?: number;
  helped_count?: number;
  saved_minutes?: number;
  solved_count?: number;
}

export interface GrowthResult {
  ok: boolean;
  schemaGap?: boolean;
  already?: boolean;
  count?: number;
}

/** 프로필의 성장 수치를 안전하게 더합니다. 새 컬럼이 없으면 false 로 조용히 종료. */
export async function addGrowth(
  admin: SupabaseClient | null,
  profileId: string,
  delta: GrowthDelta,
  reason: string,
  opts: { messageId?: string | null; createdBy?: string | null } = {},
): Promise<boolean> {
  if (!admin || !profileId) return false;
  try {
    const { data: prof, error } = await admin
      .from("comm_profiles")
      .select("id, points, helped_count, saved_minutes, solved_count")
      .eq("id", profileId)
      .maybeSingle();
    if (error || !prof) return false;

    const cur = prof as { id: string; points?: number; helped_count?: number; saved_minutes?: number; solved_count?: number };
    const patch: Record<string, number> = {};
    if (delta.points) patch.points = Math.max(0, (cur.points ?? 0) + delta.points);
    if (delta.helped_count) patch.helped_count = Math.max(0, (cur.helped_count ?? 0) + delta.helped_count);
    if (delta.saved_minutes) patch.saved_minutes = Math.max(0, (cur.saved_minutes ?? 0) + delta.saved_minutes);
    if (delta.solved_count) patch.solved_count = Math.max(0, (cur.solved_count ?? 0) + delta.solved_count);
    if (Object.keys(patch).length === 0) return true;

    const { error: upErr } = await admin.from("comm_profiles").update(patch).eq("id", profileId);
    if (upErr) return false;

    if (delta.points) {
      try {
        await admin.from("comm_point_logs").insert({
          profile_id: profileId,
          delta: delta.points,
          reason,
          message_id: opts.messageId ?? null,
          created_by: opts.createdBy ?? null,
        });
      } catch {
        // 기록 실패는 점수 지급을 막지 않습니다.
      }
    }
    return true;
  } catch {
    return false;
  }
}

async function countSuccess(admin: SupabaseClient, targetKey: string): Promise<number> {
  try {
    const { count } = await admin
      .from("comm_recipe_successes")
      .select("id", { count: "exact", head: true })
      .eq("target_key", targetKey);
    return count ?? 0;
  } catch {
    return 0;
  }
}

/** 🙌 나도 따라 해서 성공했어요! — 1인 1회 */
export async function claimRecipeSuccess(
  admin: SupabaseClient | null,
  input: { targetKey: string; messageId: string | null; userId: string; authorId: string | null },
): Promise<GrowthResult> {
  if (!admin) return { ok: false, schemaGap: true };
  const { targetKey, messageId, userId, authorId } = input;
  try {
    const { data: existing, error: exErr } = await admin
      .from("comm_recipe_successes")
      .select("id")
      .eq("target_key", targetKey)
      .eq("user_id", userId)
      .maybeSingle();
    if (exErr) {
      if (isSchemaGapError(exErr)) return { ok: false, schemaGap: true };
      return { ok: false };
    }
    if (existing) {
      return { ok: true, already: true, count: await countSuccess(admin, targetKey) };
    }

    const { error: insErr } = await admin.from("comm_recipe_successes").insert({
      target_key: targetKey,
      message_id: messageId,
      user_id: userId,
      author_id: authorId,
    });
    if (insErr) {
      if (insErr.code === "23505") {
        return { ok: true, already: true, count: await countSuccess(admin, targetKey) };
      }
      if (isSchemaGapError(insErr)) return { ok: false, schemaGap: true };
      return { ok: false };
    }

    // 누른 사람: +20점 & 아낀 시간 +15분
    await addGrowth(admin, userId, { points: POINTS.recipe_success, saved_minutes: POINTS.recipe_saved_minutes }, "recipe_success", {
      messageId,
    });
    // 원작자: +50점 & 도운 사장님 수 +1 (본인 글이면 제외)
    if (authorId && authorId !== userId) {
      await addGrowth(admin, authorId, { points: POINTS.recipe_helped, helped_count: 1 }, "recipe_helped", { messageId });
    }
    return { ok: true, already: false, count: await countSuccess(admin, targetKey) };
  } catch {
    return { ok: false };
  }
}

/** ✅ 이 방법으로 해결됐어요! — #도와주세요 답변 채택 */
export async function claimSolution(
  admin: SupabaseClient | null,
  input: { messageId: string; questionId: string; adoptedBy: string; answerAuthorId: string | null },
): Promise<GrowthResult> {
  if (!admin) return { ok: false, schemaGap: true };
  const { messageId, questionId, adoptedBy, answerAuthorId } = input;
  try {
    const { error } = await admin.from("comm_solutions").insert({
      message_id: messageId,
      question_id: questionId,
      adopted_by: adoptedBy,
    });
    if (error) {
      if (error.code === "23505") return { ok: true, already: true };
      if (isSchemaGapError(error)) return { ok: false, schemaGap: true };
      return { ok: false };
    }
    if (answerAuthorId) {
      await addGrowth(admin, answerAuthorId, { points: POINTS.solution_adopted, solved_count: 1 }, "solution_adopted", {
        messageId,
        createdBy: adoptedBy,
      });
    }
    return { ok: true, already: false };
  } catch {
    return { ok: false };
  }
}

/** 도우미·운영자의 우수 답변 보너스 (+20점, 같은 답변에 한 번만) */
export async function awardBonus(
  admin: SupabaseClient | null,
  input: { messageId: string; profileId: string; awardedBy: string },
): Promise<GrowthResult> {
  if (!admin) return { ok: false, schemaGap: true };
  try {
    const { data: prev, error: prevErr } = await admin
      .from("comm_point_logs")
      .select("id")
      .eq("message_id", input.messageId)
      .eq("reason", "bonus_answer")
      .limit(1);
    if (prevErr) {
      if (isSchemaGapError(prevErr)) return { ok: false, schemaGap: true };
      return { ok: false };
    }
    if ((prev ?? []).length > 0) return { ok: true, already: true };

    const granted = await addGrowth(admin, input.profileId, { points: POINTS.bonus_answer }, "bonus_answer", {
      messageId: input.messageId,
      createdBy: input.awardedBy,
    });
    return granted ? { ok: true, already: false } : { ok: false, schemaGap: true };
  } catch {
    return { ok: false };
  }
}

/* ------------------------------------------------------------------ */
/*  첫 3일 성장 미션                                                    */
/* ------------------------------------------------------------------ */

export const MISSION_ITEMS = [
  { key: "greeting", emoji: "👋", title: "#처음-오신-분에 첫 인사 남기기", points: POINTS.mission_greeting },
  { key: "agent", emoji: "🤖", title: "내 AI 비서 1명 데려오기", points: POINTS.mission_agent },
  { key: "success", emoji: "🙌", title: "1단계 비법 따라 해보고 '성공했어요!' 누르기", points: POINTS.mission_success },
] as const;

function toMissionState(greeting: boolean, agent: boolean, success: boolean): MissionState {
  const doneCount = [greeting, agent, success].filter(Boolean).length;
  return { greeting, agent, success, doneCount };
}

export async function computeMissionState(
  admin: SupabaseClient | null,
  userId: string,
  profile: Pick<Profile, "mission_greeting" | "mission_agent" | "mission_success"> | null,
): Promise<MissionState> {
  let greeting = profile?.mission_greeting === true;
  let agent = profile?.mission_agent === true;
  let success = profile?.mission_success === true;
  if (!admin) return toMissionState(greeting, agent, success);

  try {
    if (!greeting) {
      const { data: ch } = await admin.from("comm_channels").select("id").eq("slug", "wms-start").maybeSingle();
      if (ch?.id) {
        const { data } = await admin
          .from("comm_messages")
          .select("id")
          .eq("channel_id", ch.id)
          .eq("author_id", userId)
          .is("parent_id", null)
          .limit(1);
        greeting = (data ?? []).length > 0;
      }
    }
    if (!agent) {
      const { data } = await admin.from("comm_agents").select("id").eq("owner_id", userId).limit(1);
      agent = (data ?? []).length > 0;
    }
    if (!success) {
      const { data, error } = await admin.from("comm_recipe_successes").select("id").eq("user_id", userId).limit(1);
      if (!error) success = (data ?? []).length > 0;
    }
  } catch {
    // 업그레이드 전이면 계산된 만큼만 돌려줍니다.
  }
  return toMissionState(greeting, agent, success);
}

/**
 * 미션 달성 여부를 확인하고, 새로 달성한 미션의 점수를 한 번만 지급합니다.
 * 업그레이드 SQL 실행 전에는 점수/플래그 저장만 조용히 건너뜁니다.
 */
export async function syncMissionsForUser(
  userId: string,
): Promise<{ state: MissionState; profile: Profile | null; granted: boolean }> {
  const admin = getAdminClient();
  const profile = admin ? await fetchProfileById(admin, userId) : null;
  const state = await computeMissionState(admin, userId, profile);
  let granted = false;
  if (!admin || !profile) return { state, profile, granted };

  const flags: { achieved: boolean; already: boolean; column: string; points: number; reason: string }[] = [
    { achieved: state.greeting, already: profile.mission_greeting === true, column: "mission_greeting", points: POINTS.mission_greeting, reason: "mission_greeting" },
    { achieved: state.agent, already: profile.mission_agent === true, column: "mission_agent", points: POINTS.mission_agent, reason: "mission_agent" },
    { achieved: state.success, already: profile.mission_success === true, column: "mission_success", points: POINTS.mission_success, reason: "mission_success" },
  ];

  let changed = false;
  for (const f of flags) {
    if (!f.achieved || f.already) continue;
    try {
      const { error } = await admin.from("comm_profiles").update({ [f.column]: true }).eq("id", userId);
      if (error) continue; // 업그레이드 전(컬럼 없음)이면 다음에 다시 시도
      await addGrowth(admin, userId, { points: f.points }, f.reason);
      changed = true;
      granted = true;
    } catch {
      // ignore
    }
  }

  const fresh = changed ? await fetchProfileById(admin, userId) : profile;
  return { state, profile: fresh ?? profile, granted };
}

/** 성장 랭킹용 공개 프로필 목록 (관리 화면·명예의 전당에서 사용) */
export async function listProfilesForGrowth(supabase: SupabaseClient, limit = 500): Promise<Profile[]> {
  const { data } = await selectProfiles<Profile[]>((cols) =>
    supabase.from("comm_profiles").select(cols).order("created_at", { ascending: true }).limit(limit),
  );
  return ((data ?? []) as Profile[]).map((p) => ({
    ...p,
    role: p.role ?? "member",
    unlocked_stage: p.unlocked_stage ?? 1,
    points: p.points ?? 0,
    helped_count: p.helped_count ?? 0,
    saved_minutes: p.saved_minutes ?? 0,
    solved_count: p.solved_count ?? 0,
  }));
}
