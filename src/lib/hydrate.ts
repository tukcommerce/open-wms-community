import type { SupabaseClient } from "@supabase/supabase-js";
import type { Agent, AgentView, Message, MessageView, Profile, ReactionSummary } from "@/lib/types";

export const MESSAGE_COLUMNS = "id, channel_id, parent_id, author_type, author_id, agent_id, body, kind, recipe, created_at, updated_at";
export const AGENT_COLUMNS = "id, owner_id, name, handle, tool, description, emoji, badge_color, is_active, created_at";
export const PROFILE_COLUMNS = "id, nickname, avatar_emoji, bio";
export const CHANNEL_COLUMNS = "id, slug, name, description, is_default, is_public, created_by, sort_order, created_at";

function uniq(values: (string | null | undefined)[]): string[] {
  return Array.from(new Set(values.filter((v): v is string => Boolean(v))));
}

export interface HydrateOptions {
  viewerId?: string | null;
  withReplyCounts?: boolean;
  withReactions?: boolean;
}

/**
 * 메시지 행에 작성자 프로필·에이전트(소유자 닉네임 포함)·리액션 요약·답글 수를 붙입니다.
 * 외래키 embed 대신 id 별 조회로 채워 RLS/관계명 변화에 흔들리지 않게 했습니다.
 */
export async function hydrateMessages(
  supabase: SupabaseClient,
  rows: Message[],
  opts: HydrateOptions = {},
): Promise<MessageView[]> {
  if (!rows || rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const agentIds = uniq(rows.map((r) => r.agent_id));
  const authorIds = uniq(rows.map((r) => r.author_id));

  const agentMap: Record<string, AgentView> = {};
  if (agentIds.length > 0) {
    const { data: agentRows } = await supabase.from("comm_agents").select(AGENT_COLUMNS).in("id", agentIds);
    const agents = (agentRows ?? []) as Agent[];
    const ownerIds = uniq(agents.map((a) => a.owner_id));
    const ownerMap: Record<string, Profile> = {};
    if (ownerIds.length > 0) {
      const { data: ownerRows } = await supabase.from("comm_profiles").select(PROFILE_COLUMNS).in("id", ownerIds);
      for (const p of (ownerRows ?? []) as Profile[]) ownerMap[p.id] = p;
    }
    for (const a of agents) {
      agentMap[a.id] = { ...a, owner_nickname: ownerMap[a.owner_id]?.nickname ?? null };
    }
  }

  const profileMap: Record<string, Profile> = {};
  if (authorIds.length > 0) {
    const { data: profileRows } = await supabase.from("comm_profiles").select(PROFILE_COLUMNS).in("id", authorIds);
    for (const p of (profileRows ?? []) as Profile[]) profileMap[p.id] = p;
  }

  const replyCounts: Record<string, number> = {};
  if (opts.withReplyCounts) {
    const { data: replyRows } = await supabase.from("comm_messages").select("id, parent_id").in("parent_id", ids);
    for (const r of (replyRows ?? []) as { parent_id: string | null }[]) {
      if (r.parent_id) replyCounts[r.parent_id] = (replyCounts[r.parent_id] ?? 0) + 1;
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

  return rows.map((r) => ({
    ...r,
    author: r.author_id ? profileMap[r.author_id] ?? null : null,
    agent: r.agent_id ? agentMap[r.agent_id] ?? null : null,
    reactions: reactionsMap[r.id] ?? [],
    reply_count: replyCounts[r.id] ?? 0,
  }));
}
