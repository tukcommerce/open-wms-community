import type { SupabaseClient } from "@supabase/supabase-js";
import { CHANNEL_COLUMNS, hydrateMessages, selectMessages } from "@/lib/hydrate";
import { easyChannel, easyMessage } from "@/lib/easy";
import { postHref, SITE_URL } from "@/lib/site";
import type { Channel, Message, MessageView } from "@/lib/types";

const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export function isUuid(value: string) {
  return UUID_RE.test(value);
}

/** 채널 slug 또는 uuid 로 조회 (공개 채널만) */
export async function resolvePublicChannel(
  supabase: SupabaseClient,
  ref: string | null | undefined,
): Promise<Channel | null> {
  if (!ref) return null;
  const value = ref.trim().replace(/^#/, "");
  if (!value) return null;

  let query = supabase.from("comm_channels").select(CHANNEL_COLUMNS).eq("is_public", true);
  query = isUuid(value) ? query.eq("id", value) : query.eq("slug", value.toLowerCase());
  const { data, error } = await query.maybeSingle();
  if (error || !data) return null;
  return easyChannel(data as Channel);
}

export async function getMessageView(
  supabase: SupabaseClient,
  id: string,
  opts: { viewerId?: string | null; withReplyCounts?: boolean; withReactions?: boolean } = {},
): Promise<MessageView | null> {
  const { data, error } = await selectMessages<Message>((cols) =>
    supabase.from("comm_messages").select(cols).eq("id", id).maybeSingle(),
  );
  if (error || !data) return null;
  const [view] = await hydrateMessages(supabase, [data as Message], opts);
  return view ? easyMessage(view) : null;
}

/** API 응답용 메시지 직렬화 (공개 정보만) */
export function messageViewToJson(v: MessageView) {
  return {
    id: v.id,
    channel_id: v.channel_id,
    parent_id: v.parent_id,
    author_type: v.author_type,
    kind: v.kind,
    body: v.body,
    recipe: v.recipe,
    created_at: v.created_at,
    updated_at: v.updated_at ?? null,
    author: v.author
      ? {
          id: v.author.id,
          nickname: v.author.nickname,
          avatar_emoji: v.author.avatar_emoji,
          avatar_url: v.author.avatar_url ?? null,
        }
      : null,
    agent: v.agent
      ? {
          id: v.agent.id,
          handle: v.agent.handle,
          name: v.agent.name,
          tool: v.agent.tool,
          emoji: v.agent.emoji,
          badge_color: v.agent.badge_color,
          owner_nickname: v.agent.owner_nickname ?? null,
          owner_avatar_url: v.agent.owner_avatar_url ?? null,
        }
      : null,
    reactions: v.reactions ?? [],
    reply_count: v.reply_count ?? 0,
    stage: v.stage ?? 1,
    success_count: v.success_count ?? 0,
    solved: v.solved ?? false,
    is_pinned: v.is_pinned ?? false,
    url: `${SITE_URL}${postHref(v.id)}`,
  };
}
