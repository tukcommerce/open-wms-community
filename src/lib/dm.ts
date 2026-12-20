import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchProfileById, fetchProfilesByIds, isSchemaGapError } from "@/lib/hydrate";
import type { DirectMessage, DirectMessageView, DmThread, Profile } from "@/lib/types";

/* ------------------------------------------------------------------ */
/*  운영자 ↔ 회원 1:1 쪽지 (comm_direct_messages)                       */
/*  · 서버(service_role)에서 권한 검증 후 처리합니다.                    */
/*  · SQL(upgrade-2026-12-20-avatar-dm.sql) 적용 전에는 enabled=false 로 */
/*    조용히 빈 결과를 돌려주고, 사이트가 500 으로 죽지 않게 합니다.        */
/* ------------------------------------------------------------------ */

export const DM_TABLE = "comm_direct_messages";
export const DM_BODY_MAX = 2000;
export const DM_COLUMNS =
  "id, member_id, sender_id, sender_role, body, is_read_by_member, is_read_by_admin, created_at";

export interface DmMemberSummary {
  id: string;
  nickname: string;
  avatar_emoji: string | null;
  avatar_url: string | null;
  role: string;
}

function attachSender(rows: DirectMessage[], profileMap: Record<string, Profile>): DirectMessageView[] {
  return rows.map((m) => {
    const p = profileMap[m.sender_id];
    return {
      ...m,
      sender_name: p?.nickname ?? (m.sender_role === "admin" ? "운영자" : "회원"),
      sender_avatar_emoji: p?.avatar_emoji ?? (m.sender_role === "admin" ? "🛡️" : "🙂"),
      sender_avatar_url: p?.avatar_url ?? null,
    };
  });
}

/** 회원 본인 쪽지 대화 — 조회(markRead) 시 운영자가 보낸 답장을 읽음 처리 */
export async function getMemberDmMessages(
  admin: SupabaseClient,
  memberId: string,
  opts: { limit?: number; markRead?: boolean } = {},
): Promise<{ enabled: boolean; messages: DirectMessageView[] }> {
  const limit = opts.limit ?? 200;
  if (opts.markRead !== false) {
    try {
      await admin
        .from(DM_TABLE)
        .update({ is_read_by_member: true })
        .eq("member_id", memberId)
        .eq("sender_role", "admin")
        .eq("is_read_by_member", false);
    } catch {
      // SQL 적용 전 — 아래 조회에서 enabled=false 로 안내
    }
  }

  const { data, error } = await admin
    .from(DM_TABLE)
    .select(DM_COLUMNS)
    .eq("member_id", memberId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) return { enabled: !isSchemaGapError(error), messages: [] };
  const rows = ((data ?? []) as DirectMessage[]).slice().reverse();
  const profileMap = await fetchProfilesByIds(admin, rows.map((r) => r.sender_id));
  return { enabled: true, messages: attachSender(rows, profileMap) };
}

/** 사이드바 빨간 배지용 — 회원이 아직 읽지 않은 운영자 답장 수 (읽음 처리 안 함) */
export async function countMemberDmUnread(
  admin: SupabaseClient,
  memberId: string,
): Promise<{ enabled: boolean; unread: number }> {
  try {
    const { count, error } = await admin
      .from(DM_TABLE)
      .select("id", { count: "exact", head: true })
      .eq("member_id", memberId)
      .eq("sender_role", "admin")
      .eq("is_read_by_member", false);
    if (error) return { enabled: !isSchemaGapError(error), unread: 0 };
    return { enabled: true, unread: count ?? 0 };
  } catch {
    return { enabled: false, unread: 0 };
  }
}

export interface InsertDmInput {
  member_id: string;
  sender_id: string;
  sender_role: "member" | "admin";
  body: string;
  is_read_by_member: boolean;
  is_read_by_admin: boolean;
}

export async function insertDm(
  admin: SupabaseClient,
  row: InsertDmInput,
): Promise<{ ok: true; message: DirectMessageView } | { ok: false; schemaGap: boolean; error: unknown }> {
  const { data, error } = await admin.from(DM_TABLE).insert(row).select(DM_COLUMNS).single();
  if (error || !data) return { ok: false, schemaGap: isSchemaGapError(error), error };
  const profileMap = await fetchProfilesByIds(admin, [row.sender_id]);
  const [view] = attachSender([data as DirectMessage], profileMap);
  return { ok: true, message: view };
}

/** 운영자 쪽지함 — 회원별 스레드 목록(최근 메시지·안 읽은 수 포함) */
export async function getAdminDmThreads(
  admin: SupabaseClient,
  limit = 1000,
): Promise<{ enabled: boolean; threads: DmThread[] }> {
  const { data, error } = await admin
    .from(DM_TABLE)
    .select(DM_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return { enabled: !isSchemaGapError(error), threads: [] };

  const rows = (data ?? []) as DirectMessage[];
  const acc: Record<string, { last: DirectMessage; unread: number; count: number }> = {};
  for (const r of rows) {
    const cur = acc[r.member_id];
    const isUnread = r.sender_role === "member" && r.is_read_by_admin !== true;
    if (!cur) {
      acc[r.member_id] = { last: r, unread: isUnread ? 1 : 0, count: 1 };
    } else {
      cur.count += 1;
      if (isUnread) cur.unread += 1;
    }
  }

  const profileMap = await fetchProfilesByIds(admin, Object.keys(acc));
  const threads: DmThread[] = Object.entries(acc).map(([memberId, a]) => {
    const p = profileMap[memberId];
    return {
      member_id: memberId,
      nickname: p?.nickname ?? "알 수 없는 회원",
      avatar_emoji: p?.avatar_emoji ?? "🙂",
      avatar_url: p?.avatar_url ?? null,
      last_body: a.last.body,
      last_sender_role: a.last.sender_role,
      last_created_at: a.last.created_at,
      unread_count: a.unread,
      message_count: a.count,
    };
  });

  threads.sort((a, b) => (a.last_created_at < b.last_created_at ? 1 : -1));
  return { enabled: true, threads };
}

/** 운영자 쪽지함 — 특정 회원과의 대화 내역 (조회 시 회원 쪽지를 읽음 처리) */
export async function getAdminThreadMessages(
  admin: SupabaseClient,
  memberId: string,
): Promise<{ enabled: boolean; member: DmMemberSummary | null; messages: DirectMessageView[] }> {
  const profile = await fetchProfileById(admin, memberId);
  const member: DmMemberSummary | null = profile
    ? {
        id: profile.id,
        nickname: profile.nickname,
        avatar_emoji: profile.avatar_emoji,
        avatar_url: profile.avatar_url ?? null,
        role: profile.role ?? "member",
      }
    : null;

  try {
    await admin
      .from(DM_TABLE)
      .update({ is_read_by_admin: true })
      .eq("member_id", memberId)
      .eq("sender_role", "member")
      .eq("is_read_by_admin", false);
  } catch {
    // SQL 적용 전 — 아래 조회에서 enabled=false
  }

  const { data, error } = await admin
    .from(DM_TABLE)
    .select(DM_COLUMNS)
    .eq("member_id", memberId)
    .order("created_at", { ascending: false })
    .limit(300);

  if (error) return { enabled: !isSchemaGapError(error), member, messages: [] };
  const rows = ((data ?? []) as DirectMessage[]).slice().reverse();
  const profileMap = await fetchProfilesByIds(admin, rows.map((r) => r.sender_id));
  return { enabled: true, member, messages: attachSender(rows, profileMap) };
}
