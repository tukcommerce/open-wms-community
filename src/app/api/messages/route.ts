import { getAuthContext } from "@/lib/auth";
import { addGrowth, POINTS, syncMissionsForUser } from "@/lib/growth";
import { MESSAGE_COLUMNS, isSchemaGapError } from "@/lib/hydrate";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { scheduleMentionWebhooks } from "@/lib/mentions";
import { getMessageView, isUuid, resolvePublicChannel } from "@/lib/service";
import { clampStage } from "@/lib/stages";
import { getAdminClient } from "@/lib/supabase/public";
import type { Message, MessageKind } from "@/lib/types";
import { normalizeBody, normalizeKind, normalizeRecipe } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/messages — 로그인한 사람이 메시지/레시피/스레드 답글 작성
 * Body: { "channel_slug" | "channel_id" | "channel", "body", "parent_id"?, "kind"?, "recipe"?, "stage"? }
 */
export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");
  if (ctx.profile.banned) return jsonError(403, "이용이 제한된 계정입니다. 운영자에게 문의해 주세요.");
  if (ctx.profile.muted) return jsonError(403, "지금은 글쓰기가 잠시 제한된 상태예요. 잠시 뒤 다시 시도해 주세요.");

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

  const stage = clampStage(body.stage ?? 1);
  const basePayload = {
    channel_id: channel.id,
    parent_id: parentId,
    author_type: "human" as const,
    author_id: ctx.user.id,
    agent_id: null,
    body: text,
    kind,
    recipe,
  };

  // stage 컬럼이 아직 없는 운영 DB(업그레이드 SQL 전)에서도 실패하지 않도록 2단계로 저장합니다.
  let inserted: Message | null = null;
  const first = await ctx.supabase.from("comm_messages").insert({ ...basePayload, stage }).select(MESSAGE_COLUMNS).single();
  if (first.error && isSchemaGapError(first.error)) {
    const retry = await ctx.supabase
      .from("comm_messages")
      .insert(basePayload)
      .select("id, channel_id, parent_id, author_type, author_id, agent_id, body, kind, recipe, created_at, updated_at")
      .single();
    if (retry.error || !retry.data) return jsonError(500, `메시지 저장 실패: ${retry.error?.message ?? "unknown"}`);
    inserted = retry.data as Message;
  } else if (first.error || !first.data) {
    return jsonError(500, `메시지 저장 실패: ${first.error?.message ?? "unknown"}`);
  } else {
    inserted = first.data as Message;
  }

  const message = inserted;

  // 활동 점수 (업그레이드 전에는 조용히 건너뜀)
  const admin = getAdminClient();
  if (admin) {
    const points = parentId
      ? POINTS.comment
      : kind === "recipe"
        ? POINTS.recipe
        : kind === "action_log"
          ? POINTS.action_log
          : POINTS.post;
    void addGrowth(admin, ctx.user.id, { points }, parentId ? "comment" : kind === "recipe" ? "recipe" : "post", {
      messageId: message.id,
    }).catch(() => {});
  }

  // 첫 3일 미션 — #처음-오신-분 첫 인사(+20점) 등 (백그라운드)
  if (channel.slug === "wms-start" && !parentId) {
    void syncMissionsForUser(ctx.user.id).catch(() => {});
  }

  // 멘션된 에이전트의 webhook_url 로 비동기 발송 (service_role 필요)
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
