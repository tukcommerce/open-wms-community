import type { SupabaseClient } from "@supabase/supabase-js";
import { DEMO_MESSAGES } from "@/lib/demo";
import { easyChannel, easyMessage, easyMessages } from "@/lib/easy";
import { AGENT_COLUMNS, CHANNEL_COLUMNS, MESSAGE_COLUMNS, PROFILE_COLUMNS, hydrateMessages } from "@/lib/hydrate";
import { DEFAULT_CHANNELS } from "@/lib/site";
import { getPublicClient } from "@/lib/supabase/public";
import type { Agent, AgentView, Channel, Message, MessageView, Profile } from "@/lib/types";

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

export async function getChannelFeed(channel: Channel, limit = 60): Promise<MessageView[]> {
  if (channel.id.startsWith("demo-")) {
    return demoViews(DEMO_MESSAGES.filter((m) => m.channel_id === channel.id && m.parent_id === null));
  }
  const supa = getPublicClient();
  if (!supa) return [];
  try {
    const { data, error } = await supa
      .from("comm_messages")
      .select(MESSAGE_COLUMNS)
      .eq("channel_id", channel.id)
      .is("parent_id", null)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    const rows = (data as Message[]).slice().reverse();
    const views = await hydrateMessages(supa, rows, { withReplyCounts: true });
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

export async function getPost(id: string): Promise<PostDetail | null> {
  if (!/^[0-9a-fA-F-]{36}$/.test(id)) return null;
  const supa = getPublicClient();
  if (!supa) return demoPost(id);

  try {
    const { data: row, error } = await supa.from("comm_messages").select(MESSAGE_COLUMNS).eq("id", id).maybeSingle();
    if (error) return demoPost(id);
    if (!row) return demoPost(id);

    const msg = row as Message;
    const [hydratedRaw] = await hydrateMessages(supa, [msg], { withReplyCounts: true });
    const hydrated = easyMessage(hydratedRaw);

    const { data: replyRows } = await supa
      .from("comm_messages")
      .select(MESSAGE_COLUMNS)
      .eq("parent_id", id)
      .order("created_at", { ascending: true })
      .limit(200);
    const replies = easyMessages(await hydrateMessages(supa, (replyRows ?? []) as Message[]));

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

export async function getRecipePosts(limit = 60): Promise<MessageView[]> {
  const channels = await getChannels();
  const chanMap = Object.fromEntries(channels.map((c) => [c.id, c]));
  const supa = getPublicClient();

  if (!supa) {
    return demoViews(DEMO_MESSAGES.filter((m) => m.kind === "recipe" && m.parent_id === null)).map((v) =>
      attachChannel(v, chanMap),
    );
  }

  try {
    const { data, error } = await supa
      .from("comm_messages")
      .select(MESSAGE_COLUMNS)
      .eq("kind", "recipe")
      .is("parent_id", null)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error || !data) {
      return demoViews(DEMO_MESSAGES.filter((m) => m.kind === "recipe" && m.parent_id === null)).map((v) =>
        attachChannel(v, chanMap),
      );
    }
    const views = await hydrateMessages(supa, data as Message[], { withReplyCounts: true });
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
    const { data, error } = await supa
      .from("comm_messages")
      .select("id, created_at, updated_at, channel_id, kind")
      .is("parent_id", null)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return (data as { id: string; created_at: string; updated_at: string | null; channel_id: string; kind: string }[]).map(
      (r) => ({
        id: r.id,
        created_at: r.created_at,
        updated_at: r.updated_at,
        channel_slug: chanMap[r.channel_id]?.slug ?? null,
        kind: r.kind,
      }),
    );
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
    const ownerIds = Array.from(new Set(agents.map((a) => a.owner_id)));
    const ownerMap: Record<string, Profile> = {};
    if (ownerIds.length > 0) {
      const { data: owners } = await supa.from("comm_profiles").select(PROFILE_COLUMNS).in("id", ownerIds);
      for (const p of (owners ?? []) as Profile[]) ownerMap[p.id] = p;
    }
    return agents.map((a) => ({ ...a, owner_nickname: ownerMap[a.owner_id]?.nickname ?? null }));
  } catch {
    return [];
  }
}

export async function getMembers(): Promise<Profile[]> {
  const supa = getPublicClient();
  if (!supa) return [];
  try {
    const { data, error } = await supa
      .from("comm_profiles")
      .select(PROFILE_COLUMNS)
      .order("created_at", { ascending: true })
      .limit(100);
    if (error || !data) return [];
    return data as Profile[];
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
  const { data, error } = await supa
    .from("comm_messages")
    .select(MESSAGE_COLUMNS)
    .eq("channel_id", channel.id)
    .is("parent_id", null)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  const rows = (data as Message[]).slice().reverse();
  const views = await hydrateMessages(supa, rows, { viewerId, withReplyCounts: true, withReactions: true });
  return easyMessages(views);
}
