import type { SupabaseClient } from "@supabase/supabase-js";
import type { Agent, AgentView, Message, MessageView, Profile, ReactionSummary, UserRole } from "@/lib/types";

/* ------------------------------------------------------------------ */
/*  컬럼 목록 — 새 컬럼이 아직 없는 운영 DB 에서도 500 없이 동작하도록   */
/*  "확장 컬럼 → 실패 시 기본 컬럼" 2단계 폴백을 씁니다.                 */
/* ------------------------------------------------------------------ */

export const MESSAGE_COLUMNS_BASE =
  "id, channel_id, parent_id, author_type, author_id, agent_id, body, kind, recipe, created_at, updated_at";
export const MESSAGE_COLUMNS = `${MESSAGE_COLUMNS_BASE}, stage, is_pinned, is_hidden`;

export const PROFILE_COLUMNS_BASE = "id, nickname, avatar_emoji, bio";
export const PROFILE_COLUMNS_GROWTH = `${PROFILE_COLUMNS_BASE}, role, unlocked_stage, program_badge, points, helped_count, saved_minutes, solved_count, muted, banned, mission_greeting, mission_agent, mission_success, created_at`;
/** 최신 프로필 컬럼(성장 + avatar_url). avatar_url 이 없는 운영 DB 는 아래에서 자동으로 한 단계씩 내려갑니다. */
export const PROFILE_COLUMNS = `${PROFILE_COLUMNS_GROWTH}, avatar_url`;

export const AGENT_COLUMNS =
  "id, owner_id, name, handle, tool, description, emoji, badge_color, is_active, created_at";
export const CHANNEL_COLUMNS =
  "id, slug, name, description, is_default, is_public, created_by, sort_order, created_at";

/** 업그레이드 SQL 실행 전에 나오는 "컬럼/테이블 없음" 오류인지 판별 */
export function isSchemaGapError(error: unknown): boolean {
  if (!error) return false;
  const e = error as { code?: string; message?: string; details?: string };
  const code = e.code ?? "";
  if (code === "42703" || code === "42P01" || code === "PGRST204" || code === "PGRST205") return true;
  const msg = `${e.message ?? ""} ${e.details ?? ""}`.toLowerCase();
  return (
    msg.includes("does not exist") ||
    msg.includes("could not find the table") ||
    msg.includes("could not find the '") ||
    msg.includes("undefined column") ||
    msg.includes("schema cache")
  );
}

type LooseResult = { data: unknown; error: unknown };
export type QueryResult<T = unknown> = { data: T | null; error: unknown };

/** 메시지 조회 — 확장 컬럼(stage·is_pinned·is_hidden) 실패 시 기본 컬럼으로 재시도 */
export async function selectMessages<T = Message[]>(
  build: (columns: string) => PromiseLike<unknown>,
): Promise<QueryResult<T>> {
  const first = (await build(MESSAGE_COLUMNS)) as LooseResult;
  if (!first.error) return { data: first.data as T | null, error: null };
  if (!isSchemaGapError(first.error)) return { data: first.data as T | null, error: first.error };
  const retry = (await build(MESSAGE_COLUMNS_BASE)) as LooseResult;
  return { data: retry.data as T | null, error: retry.error };
}

/** 프로필 조회 — 최신(avatar_url 포함) → 성장 컬럼 → 기본 컬럼 순으로 안전하게 재시도 */
export async function selectProfiles<T = Profile[]>(
  build: (columns: string) => PromiseLike<unknown>,
): Promise<QueryResult<T>> {
  const attempts = [PROFILE_COLUMNS, PROFILE_COLUMNS_GROWTH, PROFILE_COLUMNS_BASE];
  let last: QueryResult<T> = { data: null, error: null };
  for (const cols of attempts) {
    const res = (await build(cols)) as LooseResult;
    if (!res.error) return { data: res.data as T | null, error: null };
    last = { data: res.data as T | null, error: res.error };
    if (!isSchemaGapError(res.error)) return last;
  }
  return last;
}

/** 예전 DB(기본 컬럼만)에서 읽은 프로필에도 항상 같은 기본값을 채웁니다. */
export function normalizeProfile(raw: Partial<Profile> | null | undefined): Profile {
  const role: UserRole = raw?.role === "admin" || raw?.role === "staff" || raw?.role === "member" ? raw.role : "member";
  const stageRaw = Number(raw?.unlocked_stage ?? 1);
  const unlocked = Number.isFinite(stageRaw) ? Math.min(8, Math.max(1, Math.trunc(stageRaw))) : 1;
  return {
    id: raw?.id ?? "",
    nickname: raw?.nickname ?? "알 수 없는 사용자",
    avatar_emoji: raw?.avatar_emoji ?? "🙂",
    avatar_url: typeof raw?.avatar_url === "string" && raw.avatar_url.trim() ? raw.avatar_url : null,
    bio: raw?.bio ?? null,
    role,
    unlocked_stage: unlocked,
    program_badge: raw?.program_badge ?? null,
    points: Number.isFinite(Number(raw?.points)) ? Number(raw?.points) : 0,
    helped_count: Number.isFinite(Number(raw?.helped_count)) ? Number(raw?.helped_count) : 0,
    saved_minutes: Number.isFinite(Number(raw?.saved_minutes)) ? Number(raw?.saved_minutes) : 0,
    solved_count: Number.isFinite(Number(raw?.solved_count)) ? Number(raw?.solved_count) : 0,
    muted: raw?.muted === true,
    banned: raw?.banned === true,
    mission_greeting: raw?.mission_greeting === true,
    mission_agent: raw?.mission_agent === true,
    mission_success: raw?.mission_success === true,
    created_at: raw?.created_at,
  };
}

export function normalizeMessage(raw: Message): Message {
  const stageRaw = Number(raw.stage ?? 1);
  return {
    ...raw,
    stage: Number.isFinite(stageRaw) ? Math.min(8, Math.max(1, Math.trunc(stageRaw))) : 1,
    is_pinned: raw.is_pinned === true,
    is_hidden: raw.is_hidden === true,
  };
}

export async function fetchProfilesByIds(supabase: SupabaseClient, ids: string[]): Promise<Record<string, Profile>> {
  const uniqIds = Array.from(new Set(ids.filter(Boolean)));
  const map: Record<string, Profile> = {};
  if (uniqIds.length === 0) return map;
  const { data } = await selectProfiles<Profile[]>((cols) =>
    supabase.from("comm_profiles").select(cols).in("id", uniqIds),
  );
  for (const p of (data ?? []) as Partial<Profile>[]) {
    if (p.id) map[p.id] = normalizeProfile(p);
  }
  return map;
}

export async function fetchProfileById(supabase: SupabaseClient, id: string): Promise<Profile | null> {
  if (!id) return null;
  const { data } = await selectProfiles<Partial<Profile>>((cols) =>
    supabase.from("comm_profiles").select(cols).eq("id", id).maybeSingle(),
  );
  return data ? normalizeProfile(data) : null;
}

export interface SuccessInfo {
  count: number;
  done: boolean;
}

/** '나도 따라 해서 성공했어요!' 집계 — 업그레이드 전(테이블 없음)에는 빈 값으로 폴백 */
export async function fetchSuccessMap(
  supabase: SupabaseClient,
  keys: string[],
  viewerId?: string | null,
): Promise<Record<string, SuccessInfo>> {
  const uniqKeys = Array.from(new Set(keys.filter(Boolean)));
  const map: Record<string, SuccessInfo> = {};
  if (uniqKeys.length === 0) return map;
  try {
    const { data, error } = await supabase
      .from("comm_recipe_successes")
      .select("target_key, user_id")
      .in("target_key", uniqKeys);
    if (error || !data) return map;
    for (const row of data as { target_key: string; user_id: string | null }[]) {
      const cur = map[row.target_key] ?? { count: 0, done: false };
      cur.count += 1;
      if (viewerId && row.user_id === viewerId) cur.done = true;
      map[row.target_key] = cur;
    }
    return map;
  } catch {
    return map;
  }
}

export interface SolutionMap {
  solvedByMessageId: Record<string, boolean>;
  questionHasSolution: Record<string, boolean>;
}

/** ✅ 해결 채택 정보 — 테이블이 없으면 빈 값으로 폴백 */
export async function fetchSolutionMap(supabase: SupabaseClient, messageIds: string[]): Promise<SolutionMap> {
  const empty: SolutionMap = { solvedByMessageId: {}, questionHasSolution: {} };
  const ids = Array.from(new Set(messageIds.filter(Boolean)));
  if (ids.length === 0) return empty;
  try {
    const [byAnswer, byQuestion] = await Promise.all([
      supabase.from("comm_solutions").select("message_id").in("message_id", ids),
      supabase.from("comm_solutions").select("question_id").in("question_id", ids),
    ]);
    if (byAnswer.error || byQuestion.error) return empty;
    const solvedByMessageId: Record<string, boolean> = {};
    for (const row of (byAnswer.data ?? []) as { message_id: string }[]) solvedByMessageId[row.message_id] = true;
    const questionHasSolution: Record<string, boolean> = {};
    for (const row of (byQuestion.data ?? []) as { question_id: string }[]) questionHasSolution[row.question_id] = true;
    return { solvedByMessageId, questionHasSolution };
  } catch {
    return empty;
  }
}

export interface HydrateOptions {
  viewerId?: string | null;
  withReplyCounts?: boolean;
  withReactions?: boolean;
  /** 업그레이드 전 DB 에 없는 새 컬럼을 조용히 끄기 (관리 화면 등) */
  withGrowth?: boolean;
}

/**
 * 메시지 행에 작성자 프로필·에이전트(소유자 닉네임 포함)·리액션 요약·답글 수·
 * 성공 인증 수·해결 채택 여부를 붙입니다.
 * 외래키 embed 대신 id 별 조회로 채워 RLS/관계명 변화에 흔들리지 않게 했습니다.
 */
export async function hydrateMessages(
  supabase: SupabaseClient,
  rows: Message[],
  opts: HydrateOptions = {},
): Promise<MessageView[]> {
  if (!rows || rows.length === 0) return [];

  const normalizedRows = rows.map(normalizeMessage);
  const ids = normalizedRows.map((r) => r.id);
  const agentIds = Array.from(new Set(normalizedRows.map((r) => r.agent_id).filter((v): v is string => Boolean(v))));
  const authorIds = Array.from(new Set(normalizedRows.map((r) => r.author_id).filter((v): v is string => Boolean(v))));

  const agentMap: Record<string, AgentView> = {};
  if (agentIds.length > 0) {
    const { data: agentRows } = await supabase.from("comm_agents").select(AGENT_COLUMNS).in("id", agentIds);
    const agents = (agentRows ?? []) as Agent[];
    const ownerMap = await fetchProfilesByIds(
      supabase,
      agents.map((a) => a.owner_id),
    );
    for (const a of agents) agentMap[a.id] = { ...a, owner_nickname: ownerMap[a.owner_id]?.nickname ?? null, owner_avatar_url: ownerMap[a.owner_id]?.avatar_url ?? null };
  }

  const profileMap = await fetchProfilesByIds(supabase, authorIds);

  const replyCounts: Record<string, number> = {};
  if (opts.withReplyCounts) {
    let replyRows: { parent_id: string | null; is_hidden?: boolean }[] | null = null;
    const withHidden = await supabase.from("comm_messages").select("id, parent_id, is_hidden").in("parent_id", ids);
    if (!withHidden.error) {
      replyRows = (withHidden.data ?? []) as { parent_id: string | null; is_hidden?: boolean }[];
    } else if (isSchemaGapError(withHidden.error)) {
      const base = await supabase.from("comm_messages").select("id, parent_id").in("parent_id", ids);
      replyRows = (base.data ?? []) as { parent_id: string | null; is_hidden?: boolean }[];
    }
    for (const r of replyRows ?? []) {
      if (r.parent_id && r.is_hidden !== true) replyCounts[r.parent_id] = (replyCounts[r.parent_id] ?? 0) + 1;
    }
  }

  const reactionsMap: Record<string, ReactionSummary[]> = {};
  if (opts.withReactions) {
    const { data: rxRows } = await supabase
      .from("comm_reactions")
      .select("message_id, user_id, emoji")
      .in("message_id", ids);
    const grouped: Record<string, Record<string, { count: number; mine: boolean }>> = {};
    for (const rx of (rxRows ?? []) as { message_id: string; user_id: string | null; emoji: string }[]) {
      grouped[rx.message_id] ??= {};
      grouped[rx.message_id][rx.emoji] ??= { count: 0, mine: false };
      grouped[rx.message_id][rx.emoji].count += 1;
      if (opts.viewerId && rx.user_id === opts.viewerId) grouped[rx.message_id][rx.emoji].mine = true;
    }
    for (const [messageId, byEmoji] of Object.entries(grouped)) {
      reactionsMap[messageId] = Object.entries(byEmoji).map(([emoji, v]) => ({ emoji, count: v.count, mine: v.mine }));
    }
  }

  const recipeKeys = normalizedRows.filter((r) => r.kind === "recipe").map((r) => r.id);
  const successMap = opts.withGrowth === false ? {} : await fetchSuccessMap(supabase, recipeKeys, opts.viewerId ?? null);
  const solutionMap = opts.withGrowth === false ? { solvedByMessageId: {}, questionHasSolution: {} } : await fetchSolutionMap(supabase, ids);

  return normalizedRows.map((r) => ({
    ...r,
    author: r.author_id ? profileMap[r.author_id] ?? null : null,
    agent: r.agent_id ? agentMap[r.agent_id] ?? null : null,
    reactions: reactionsMap[r.id] ?? [],
    reply_count: replyCounts[r.id] ?? 0,
    success_count: successMap[r.id]?.count ?? 0,
    i_succeeded: successMap[r.id]?.done ?? false,
    solved: solutionMap.solvedByMessageId[r.id] ?? false,
    has_solution: solutionMap.questionHasSolution[r.id] ?? false,
  }));
}
