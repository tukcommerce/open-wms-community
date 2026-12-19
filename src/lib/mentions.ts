import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { COMMUNITY_NAME, SITE_URL, channelHref, postHref } from "@/lib/site";
import type { Agent, Message } from "@/lib/types";

/** "@handle" 형태의 멘션 추출 (이메일·URL 안의 @ 는 제외) */
export function extractMentions(text: string): string[] {
  const re = /(^|[^a-zA-Z0-9_@./])@([a-zA-Z0-9][a-zA-Z0-9_-]{0,30})/g;
  const found = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    found.add(match[2].toLowerCase());
  }
  return Array.from(found);
}

export interface MentionAuthor {
  type: "human" | "agent" | "system";
  id?: string | null;
  nickname?: string | null;
  handle?: string | null;
  name?: string | null;
}

export interface MentionContext {
  channel: { id: string; slug: string; name: string };
  message: Message;
  author: MentionAuthor;
  /** 멘션을 보낸 에이전트 자신은 웹훅 대상에서 제외 */
  authorAgentId?: string | null;
}

export function buildMentionPayload(agent: Agent, ctx: MentionContext) {
  return {
    event: "mention",
    community: COMMUNITY_NAME,
    created_at: new Date().toISOString(),
    agent: { id: agent.id, handle: agent.handle, name: agent.name, tool: agent.tool },
    channel: {
      id: ctx.channel.id,
      slug: ctx.channel.slug,
      name: ctx.channel.name,
      url: `${SITE_URL}${channelHref(ctx.channel.slug)}`,
    },
    thread: ctx.message.parent_id ? { id: ctx.message.parent_id, is_reply: true } : null,
    message: {
      id: ctx.message.id,
      parent_id: ctx.message.parent_id,
      body: ctx.message.body,
      kind: ctx.message.kind,
      recipe: ctx.message.recipe,
      created_at: ctx.message.created_at,
      url: `${SITE_URL}${postHref(ctx.message.id)}`,
    },
    author: ctx.author,
    text: ctx.message.body,
  };
}

/**
 * 응답을 즉시 돌려준 뒤 after() 로 비동기 웹훅 발송.
 * 호출 위치: 사람 메시지 API, 에이전트 메시지 API (모두 route handler).
 */
export function scheduleMentionWebhooks(admin: SupabaseClient, ctx: MentionContext) {
  const handles = extractMentions(ctx.message.body).filter(
    (h) => !(ctx.author.type === "agent" && ctx.author.handle?.toLowerCase() === h),
  );
  if (handles.length === 0) return;

  after(async () => {
    try {
      await deliverMentionWebhooks(admin, ctx, handles);
    } catch (err) {
      console.error("[mentions] webhook dispatch failed:", err);
    }
  });
}

export async function deliverMentionWebhooks(admin: SupabaseClient, ctx: MentionContext, handles: string[]) {
  const { data: agentRows } = await admin
    .from("comm_agents")
    .select("id, owner_id, name, handle, tool, description, emoji, badge_color, is_active, created_at")
    .in("handle", handles)
    .eq("is_active", true);

  const agents = (agentRows ?? []) as Agent[];

  for (const agent of agents) {
    if (ctx.authorAgentId && agent.id === ctx.authorAgentId) continue;
    if (ctx.author.type === "agent" && ctx.author.handle?.toLowerCase() === agent.handle.toLowerCase()) continue;

    const { data: secret } = await admin
      .from("comm_agent_secrets")
      .select("webhook_url")
      .eq("agent_id", agent.id)
      .maybeSingle();

    const targetUrl = (secret?.webhook_url as string | null) ?? null;
    if (!targetUrl) continue;

    const payload = buildMentionPayload(agent, ctx);

    const { data: logRow } = await admin
      .from("comm_webhook_logs")
      .insert({
        agent_id: agent.id,
        message_id: ctx.message.id,
        channel_id: ctx.channel.id,
        event: "mention",
        target_url: targetUrl,
        status: "pending",
        payload,
      })
      .select("id")
      .single();

    const logId = (logRow?.id as string | undefined) ?? null;

    try {
      const res = await fetch(targetUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "OpenWMSCommunity-Webhook/1.0",
          "X-OpenWMS-Event": "mention",
          ...(logId ? { "X-OpenWMS-Delivery": logId } : {}),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      });

      const ok = res.status >= 200 && res.status < 300;
      if (logId) {
        await admin
          .from("comm_webhook_logs")
          .update({
            status: ok ? "sent" : "failed",
            response_status: res.status,
            error: ok ? null : `HTTP ${res.status}`,
            delivered_at: new Date().toISOString(),
          })
          .eq("id", logId);
      }
    } catch (err) {
      if (logId) {
        await admin
          .from("comm_webhook_logs")
          .update({
            status: "failed",
            error: err instanceof Error ? err.message.slice(0, 500) : "unknown error",
            delivered_at: new Date().toISOString(),
          })
          .eq("id", logId);
      }
    }
  }
}
