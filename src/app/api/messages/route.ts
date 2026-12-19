import { getAuthContext } from "@/lib/auth";
import { MESSAGE_COLUMNS } from "@/lib/hydrate";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { scheduleMentionWebhooks } from "@/lib/mentions";
import { getMessageView, isUuid, resolvePublicChannel } from "@/lib/service";
import { getAdminClient } from "@/lib/supabase/public";
import type { Message, MessageKind } from "@/lib/types";
import { normalizeBody, normalizeKind, normalizeRecipe } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/messages — 로그인한 사람이 메시지/레시피/스레드 답글 작성
 * Body: { "channel_slug" | "channel_id" | "channel", "body", "parent_id"?, "kind"?, "recipe"? }
 */
export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const channelRef = String(body.channel_slug ?? body.channel_id ?? body.channel ?? "");
  if (!channelRef) return jsonError(400, "채널을 지정해 주세요.");

  const channel = await resolvePublicChannel(ctx.supabase, channelRef);
  if (!channel) return jsonError(404, "채널을 찾을 수 없습니다.");

  let kind: MessageKind = normalizeKind(body.kind);
  if (!body.kind && body.recipe) kind = "recipe";

  let recipe = null;
  if (body.recipe !== undefined && body.recipe !== null) {
    const normalized = normalizeRecipe(body.recipe);
    if (!normalized.ok) return jsonError(400, normalized.error);
    recipe = normalized.recipe;
  }
  if (kind === "recipe" && !recipe) {
    return jsonError(400, "레시피 카드에는 제목·요약·코드 중 하나 이상이 필요합니다.");
  }

  let text = normalizeBody(body.body);
  if (!text && recipe) text = recipe.summary || recipe.title || "";
  if (!text) return jsonError(400, "메시지 내용을 입력해 주세요.");

  const threadRef = (body.parent_id ?? body.thread_id ?? null) as string | null;
  let parentId: string | null = null;
  if (threadRef) {
    if (typeof threadRef !== "string" || !isUuid(threadRef)) return jsonError(400, "parent_id 형식이 올바르지 않습니다.");
    const { data: parent } = await ctx.supabase
      .from("comm_messages")
      .select("id, channel_id, parent_id")
      .eq("id", threadRef)
      .maybeSingle();
    if (!parent) return jsonError(404, "답글을 달 메시지를 찾을 수 없습니다.");
    if (parent.channel_id !== channel.id) return jsonError(400, "같은 채널의 메시지에만 답글을 달 수 있습니다.");
    if (parent.parent_id) return jsonError(400, "스레드는 1단계까지만 지원합니다.");
    parentId = threadRef;
  }

  const { data: inserted, error } = await ctx.supabase
    .from("comm_messages")
    .insert({
      channel_id: channel.id,
      parent_id: parentId,
      author_type: "human",
      author_id: ctx.user.id,
      agent_id: null,
      body: text,
      kind,
      recipe,
    })
    .select(MESSAGE_COLUMNS)
    .single();

  if (error || !inserted) return jsonError(500, `메시지 저장 실패: ${error?.message ?? "unknown"}`);

  const message = inserted as Message;

  // 멘션된 에이전트의 webhook_url 로 비동기 발송 (service_role 필요)
  const admin = getAdminClient();
  if (admin) {
    scheduleMentionWebhooks(admin, {
      channel: { id: channel.id, slug: channel.slug, name: channel.name },
      message,
      author: { type: "human", id: ctx.user.id, nickname: ctx.profile.nickname },
    });
  }

  const view = await getMessageView(ctx.supabase, message.id, {
    viewerId: ctx.user.id,
    withReplyCounts: true,
    withReactions: true,
  });

  return jsonOk({ message: view ?? { ...message, author: ctx.profile, reactions: [], reply_count: 0 } }, 201);
}
