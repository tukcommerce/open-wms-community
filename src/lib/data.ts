import type { SupabaseClient } from "@supabase/supabase-js";
import { DEMO_MESSAGES } from "@/lib/demo";
import { easyChannel, easyMessage, easyMessages } from "@/lib/easy";
import {
  AGENT_COLUMNS,
  CHANNEL_COLUMNS,
  fetchProfilesByIds,
  hydrateMessages,
  isSchemaGapError,
  normalizeProfile,
  selectMessages,
  selectProfiles,
} from "@/lib/hydrate";
import { DEFAULT_CHANNELS } from "@/lib/site";
import { STAGES, mergeStageRules, type StageDef } from "@/lib/stages";
import { getPublicClient } from "@/lib/supabase/public";
import type { Agent, AgentView, Channel, Message, MessageView, Profile, StageRule } from "@/lib/types";

/* ------------------------------------------------------------------ */
/*  데모(로컬·Supabase 미연결) 폴백                                    */
/* ------------------------------------------------------------------ */

function demoViews(rows: Message[]): MessageView[] {
  return rows.map((r) =>
    easyMessage({
      ...r,
      author: null,
      agent: null,
      reactions: [],
      reply_count: DEMO_MESSAGES.filter((x) => x.parent_id === r.id).length,
    }),
  );
}

function demoPost(id: string): PostDetail | null {
  const row = DEMO_MESSAGES.find((m) => m.id === id);
  if (!row) return null;
  const channel = DEFAULT_CHANNELS.find((c) => c.id === row.channel_id) ?? null;
  const replies = DEMO_MESSAGES.filter((m) => m.parent_id === id);
  const [post] = demoViews([row]);
  return {
    post: {
      ...post,
      channel_slug: channel?.slug,
      channel_name: channel?.name,
      reply_count: replies.length,
    },
    replies: demoViews(replies),
    channel,
  };
}

/* ------------------------------------------------------------------ */
/*  공개 읽기 (SSR · sitemap · llms.txt)                               */
/* ------------------------------------------------------------------ */

export async function getChannels(): Promise<Channel[]> {
  const supa = getPublicClient();
  if (!supa) return DEFAULT_CHANNELS;
  try {
    const { data, error } = await supa
      .from("comm_channels")
      .select(CHANNEL_COLUMNS)
      .eq("is_public", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error || !data || data.length === 0) return DEFAULT_CHANNELS;
    return (data as Channel[]).map(easyChannel);
  } catch {
    return DEFAULT_CHANNELS;
  }
}

export async function getChannelBySlug(slug: string): Promise<Channel | null> {
  const channels = await getChannels();
  return channels.find((c) => c.slug === slug) ?? null;
}

export async function getChannelFeed(channel: Channel, limit = 60, viewerId?: string | null): Promise<MessageView[]> {
  if (channel.id.startsWith("demo-")) {
    return demoViews(DEMO_MESSAGES.filter((m) => m.channel_id === channel.id && m.parent_id === null));
  }
  const supa = getPublicClient();
  if (!supa) return [];
  try {
    const { data, error } = await selectMessages((cols) =>
      supa
        .from("comm_messages")
        .select(cols)
        .eq("channel_id", channel.id)
        .is("parent_id", null)
        .order("created_at", { ascending: false })
        .limit(limit),
    );
    if (error || !data) return [];
    // 숨김 처리된 글은 공개 화면에서 뺍니다. (업그레이드 전에는 is_hidden 이 없어 모두 공개)
    const rows = (data as Message[])
      .filter((m) => m.is_hidden !== true)
      .slice()
      .reverse();
    const views = await hydrateMessages(supa, rows, { viewerId, withReplyCounts: true });
    return easyMessages(views);
  } catch {
    return [];
  }
}

export interface PostDetail {
  post: MessageView;
  replies: MessageView[];
  channel: Channel | null;
}

export async function getPost(id: string, viewerId?: string | null): Promise<PostDetail | null> {
  if (!/^[0-9a-fA-F-]{36}$/.test(id)) return null;
  const supa = getPublicClient();
  if (!supa) return demoPost(id);

  try {
    const { data: row, error } = await selectMessages<Message>((cols) =>
      supa.from("comm_messages").select(cols).eq("id", id).maybeSingle(),
    );
    if (error) return demoPost(id);
    if (!row) return demoPost(id);

    const msg = row as Message;
    if (msg.is_hidden === true) return null;
    const [hydratedRaw] = await hydrateMessages(supa, [msg], { viewerId, withReplyCounts: true });
    const hydrated = easyMessage(hydratedRaw);

    const { data: replyRows } = await selectMessages((cols) =>
      supa
        .from("comm_messages")
        .select(cols)
        .eq("parent_id", id)
        .order("created_at", { ascending: true })
        .limit(200),
    );
    const visibleReplies = ((replyRows ?? []) as Message[]).filter((r) => r.is_hidden !== true);
    const replies = easyMessages(await hydrateMessages(supa, visibleReplies, { viewerId }));

    const { data: ch } = await supa.from("comm_channels").select(CHANNEL_COLUMNS).eq("id", msg.channel_id).maybeSingle();
    const channel = ch ? easyChannel(ch as Channel) : null;

    return {
      post: {
        ...hydrated,
        channel_slug: channel?.slug,
        channel_name: channel?.name,
        reply_count: replies.length,
      },
      replies,
      channel,
    };
  } catch {
    return demoPost(id);
  }
}

function attachChannel(view: MessageView, chanMap: Record<string, Channel>): MessageView {
  const c = chanMap[view.channel_id];
  return { ...view, channel_slug: c?.slug, channel_name: c?.name };
}

export async function getRecipePosts(limit = 100, viewerId?: string | null): Promise<MessageView[]> {
  const channels = await getChannels();
  const chanMap = Object.fromEntries(channels.map((c) => [c.id, c]));
  const supa = getPublicClient();

  if (!supa) {
    return demoViews(DEMO_MESSAGES.filter((m) => m.kind === "recipe" && m.parent_id === null)).map((v) =>
      attachChannel(v, chanMap),
    );
  }

  try {
    const { data, error } = await selectMessages((cols) =>
      supa
        .from("comm_messages")
        .select(cols)
        .eq("kind", "recipe")
        .is("parent_id", null)
        .order("created_at", { ascending: false })
        .limit(limit),
    );
    if (error || !data) {
      return demoViews(DEMO_MESSAGES.filter((m) => m.kind === "recipe" && m.parent_id === null)).map((v) =>
        attachChannel(v, chanMap),
      );
    }
    const visible = (data as Message[]).filter((m) => m.is_hidden !== true);
    const views = await hydrateMessages(supa, visible, { viewerId, withReplyCounts: true });
    return easyMessages(views.map((v) => attachChannel(v, chanMap)));
  } catch {
    return [];
  }
}

export interface SitemapPost {
  id: string;
  created_at: string;
  updated_at: string | null;
  channel_slug: string | null;
  kind: string;
}

export async function getPostsForSitemap(limit = 500): Promise<SitemapPost[]> {
  const channels = await getChannels();
  const chanMap = Object.fromEntries(channels.map((c) => [c.id, c]));
  const supa = getPublicClient();

  if (!supa) {
    return DEMO_MESSAGES.filter((m) => m.parent_id === null).map((m) => ({
      id: m.id,
      created_at: m.created_at,
      updated_at: m.updated_at ?? m.created_at,
      channel_slug: chanMap[m.channel_id]?.slug ?? null,
      kind: m.kind,
    }));
  }

  try {
    type Row = { id: string; created_at: string; updated_at: string | null; channel_id: string; kind: string; is_hidden?: boolean };
    const first = await supa
      .from("comm_messages")
      .select("id, created_at, updated_at, channel_id, kind, is_hidden")
      .is("parent_id", null)
      .order("created_at", { ascending: false })
      .limit(limit);
    let rows: Row[] | null = first.data as Row[] | null;
    if (first.error) {
      if (!isSchemaGapError(first.error)) return [];
      const base = await supa
        .from("comm_messages")
        .select("id, created_at, updated_at, channel_id, kind")
        .is("parent_id", null)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (base.error) return [];
      rows = base.data as Row[] | null;
    }
    if (!rows) return [];
    return rows
      .filter((r) => r.is_hidden !== true)
      .map((r) => ({
        id: r.id,
        created_at: r.created_at,
        updated_at: r.updated_at,
        channel_slug: chanMap[r.channel_id]?.slug ?? null,
        kind: r.kind,
      }));
  } catch {
    return [];
  }
}

export interface CommunityStats {
  channels: number;
  recipes: number;
  agents: number;
  messages: number;
}

export async function getCommunityStats(): Promise<CommunityStats> {
  const demo: CommunityStats = {
    channels: DEFAULT_CHANNELS.length,
    recipes: DEMO_MESSAGES.filter((m) => m.kind === "recipe").length,
    agents: 0,
    messages: DEMO_MESSAGES.length,
  };
  const supa = getPublicClient();
  if (!supa) return demo;

  try {
    const [ch, rc, ag, ms] = await Promise.all([
      supa.from("comm_channels").select("id", { count: "exact", head: true }).eq("is_public", true),
      supa.from("comm_messages").select("id", { count: "exact", head: true }).eq("kind", "recipe").is("parent_id", null),
      supa.from("comm_agents").select("id", { count: "exact", head: true }).eq("is_active", true),
      supa.from("comm_messages").select("id", { count: "exact", head: true }),
    ]);
    if (ch.error && rc.error) return demo;
    return {
      channels: ch.count ?? demo.channels,
      recipes: rc.count ?? demo.recipes,
      agents: ag.count ?? 0,
      messages: ms.count ?? demo.messages,
    };
  } catch {
    return demo;
  }
}

export async function getAgentsWithOwners(): Promise<AgentView[]> {
  const supa = getPublicClient();
  if (!supa) return [];
  try {
    const { data, error } = await supa
      .from("comm_agents")
      .select(AGENT_COLUMNS)
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .limit(200);
    if (error || !data) return [];
    const agents = data as Agent[];
    const ownerMap = await fetchProfilesByIds(
      supa,
      agents.map((a) => a.owner_id),
    );
    return agents.map((a) => ({
      ...a,
      owner_nickname: ownerMap[a.owner_id]?.nickname ?? null,
      owner_avatar_url: ownerMap[a.owner_id]?.avatar_url ?? null,
    }));
  } catch {
    return [];
  }
}

export async function getMembers(): Promise<Profile[]> {
  const supa = getPublicClient();
  if (!supa) return [];
  try {
    const { data, error } = await selectProfiles<Profile[]>((cols) =>
      supa.from("comm_profiles").select(cols).order("created_at", { ascending: true }).limit(200),
    );
    if (error || !data) return [];
    return (data as Partial<Profile>[]).map(normalizeProfile);
  } catch {
    return [];
  }
}

export async function getChannelMessagesForChat(
  supa: SupabaseClient,
  channel: Channel,
  viewerId: string,
  limit = 100,
): Promise<MessageView[]> {
  const { data, error } = await selectMessages((cols) =>
    supa
      .from("comm_messages")
      .select(cols)
      .eq("channel_id", channel.id)
      .is("parent_id", null)
      .order("created_at", { ascending: false })
      .limit(limit),
  );
  if (error || !data) return [];
  const rows = (data as Message[])
    .filter((m) => m.is_hidden !== true)
    .slice()
    .reverse();
  const views = await hydrateMessages(supa, rows, { viewerId, withReplyCounts: true, withReactions: true });
  return easyMessages(views);
}

/** 1~8단계 운영자 설정 불러오기 — 테이블이 없으면 기본 8단계로 폴백 */
export async function getStageDefs(): Promise<StageDef[]> {
  const supa = getPublicClient();
  if (!supa) return STAGES;
  try {
    const { data, error } = await supa
      .from("comm_stage_rules")
      .select("stage, name, summary, access, updated_at")
      .order("stage", { ascending: true });
    if (error || !data) return STAGES;
    return mergeStageRules(data as Partial<StageRule>[]);
  } catch {
    return STAGES;
  }
}

export interface HallOfFame {
  topPoints: Profile[];
  topHelped: Profile[];
  totals: {
    members: number;
    savedMinutes: number;
    helped: number;
    solved: number;
  };
}

/** 🏆 명예의 전당 — 활동 점수·도운 사장님 수 랭킹과 함께 아낀 시간 누계 */
export async function getHallOfFame(limit = 20): Promise<HallOfFame> {
  const empty: HallOfFame = { topPoints: [], topHelped: [], totals: { members: 0, savedMinutes: 0, helped: 0, solved: 0 } };
  const supa = getPublicClient();
  if (!supa) return empty;
  try {
    const { data, error } = await selectProfiles<Profile[]>((cols) =>
      supa.from("comm_profiles").select(cols).order("created_at", { ascending: true }).limit(1000),
    );
    if (error || !data) return empty;
    const profiles = (data as Partial<Profile>[]).map(normalizeProfile);
    const totals = profiles.reduce(
      (acc, p) => {
        acc.savedMinutes += p.saved_minutes ?? 0;
        acc.helped += p.helped_count ?? 0;
        acc.solved += p.solved_count ?? 0;
        return acc;
      },
      { members: profiles.length, savedMinutes: 0, helped: 0, solved: 0 },
    );
    const topPoints = profiles
      .slice()
      .sort((a, b) => (b.points ?? 0) - (a.points ?? 0) || (b.helped_count ?? 0) - (a.helped_count ?? 0))
      .slice(0, limit);
    const topHelped = profiles
      .slice()
      .filter((p) => (p.helped_count ?? 0) > 0)
      .sort((a, b) => (b.helped_count ?? 0) - (a.helped_count ?? 0) || (b.points ?? 0) - (a.points ?? 0))
      .slice(0, limit);
    return { topPoints, topHelped, totals };
  } catch {
    return empty;
  }
}
