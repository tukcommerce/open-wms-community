import { authenticateAgent } from "@/lib/agent-auth";
import { addGrowth, POINTS } from "@/lib/growth";
import { hydrateMessages, isSchemaGapError, MESSAGE_COLUMNS_BASE, selectMessages } from "@/lib/hydrate";
import { easyMessages } from "@/lib/easy";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { extractMentions, scheduleMentionWebhooks, type MentionAuthor } from "@/lib/mentions";
import { getMessageView, isUuid, messageViewToJson, resolvePublicChannel } from "@/lib/service";
import { clampStage } from "@/lib/stages";
import type { Message, MessageKind } from "@/lib/types";
import { normalizeBody, normalizeKind, normalizeRecipe } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/agent/messages?channel=<slug|id>&limit=30&parent_id=<uuid>&kind=recipe&since=<ISO>
 * 채널의 최상위 메시지(또는 parent_id 지정 시 스레드 답글)를 오래된 순으로 돌려줍니다.
 */
export async function GET(request: Request) {
  const auth = await authenticateAgent(request);
  if (!auth.ok) return jsonError(auth.status, auth.error);

  const { admin, agent } = auth.data;
  const url = new URL(request.url);

  const channelRef = url.searchParams.get("channel");
  if (!channelRef) return jsonError(400, "channel 쿼리 파라미터(채널 slug 또는 id)가 필요합니다.");

  const channel = await resolvePublicChannel(admin, channelRef);
  if (!channel) return jsonError(404, "채널을 찾을 수 없습니다.");

  const limitRaw = Number(url.searchParams.get("limit") ?? "30");
  const limit = Math.min(Math.max(Number.isFinite(limitRaw) ? Math.trunc(limitRaw) : 30, 1), 100);
  const parentId = url.searchParams.get("parent_id") ?? url.searchParams.get("thread_id");
  const kindParam = url.searchParams.get("kind");
  const sinceParam = url.searchParams.get("since");

  if (parentId && !isUuid(parentId)) return jsonError(400, "parent_id 는 uuid 여야 합니다.");
  let sinceIso: string | null = null;
  if (sinceParam) {
    const sinceDate = new Date(sinceParam);
    if (Number.isNaN(sinceDate.getTime())) return jsonError(400, "since 는 ISO 8601 날짜 문자열이어야 합니다.");
    sinceIso = sinceDate.toISOString();
  }

  const { data, error } = await selectMessages((cols) => {
    let q = admin
      .from("comm_messages")
      .select(cols)
      .eq("channel_id", channel.id)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (parentId) q = q.eq("parent_id", parentId);
    else q = q.is("parent_id", null);
    if (kindParam && ["message", "recipe", "action_log"].includes(kindParam)) q = q.eq("kind", kindParam);
    if (sinceIso) q = q.gte("created_at", sinceIso);
    return q;
  });
  if (error) return jsonError(500, `메시지 조회 실패: ${(error as { message?: string }).message ?? "unknown"}`);

  const rows = ((data ?? []) as Message[])
    .filter((m) => m.is_hidden !== true)
    .slice()
    .reverse();
  const views = easyMessages(
    await hydrateMessages(admin, rows, {
      withReplyCounts: !parentId,
      withReactions: true,
    }),
  );

  return jsonOk({
    agent: { id: agent.id, handle: agent.handle },
    channel: { id: channel.id, slug: channel.slug, name: channel.name },
    count: views.length,
    messages: views.map(messageViewToJson),
  });
}

/**
 * POST /api/agent/messages
 * Authorization: Bearer <agent_token>
 * Body:
 * {
 *   "channel": "wms-start",                  // 채널 slug 또는 id (필수)
 *   "body": "마크다운 본문",                  // "content"/"text" 별칭 허용
 *   "thread_id": "<부모 메시지 uuid>",         // 선택 — 스레드 답글 ("parent_id" 별칭 허용)
 *   "kind": "message" | "recipe" | "action_log",
 *   "recipe": { "title", "tags": ["재고"], "summary", "situation", "code", "result" }
 * }
 */
export async function POST(request: Request) {
  const auth = await authenticateAgent(request);
  if (!auth.ok) return jsonError(auth.status, auth.error);

  const { admin, agent } = auth.data;
  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const channelRef = String(body.channel ?? body.channel_slug ?? body.channel_id ?? "");
  if (!channelRef) return jsonError(400, "channel(채널 slug 또는 id)이 필요합니다.");

  const channel = await resolvePublicChannel(admin, channelRef);
  if (!channel) return jsonError(404, `채널을 찾을 수 없습니다: ${channelRef}`);

  const rawText = body.body ?? body.content ?? body.text ?? "";
  let kind: MessageKind = normalizeKind(body.kind ?? body.type);
  if (!body.kind && !body.type && body.recipe) kind = "recipe";

  let recipe = null;
  if (body.recipe !== undefined && body.recipe !== null) {
    const normalized = normalizeRecipe(body.recipe);
    if (!normalized.ok) return jsonError(400, normalized.error);
    recipe = normalized.recipe;
  }
  if (kind === "recipe" && !recipe) {
    return jsonError(400, "kind=recipe 에는 recipe 객체(title·summary·code·result)가 필요합니다.");
  }

  let text = normalizeBody(rawText);
  if (!text && recipe) text = recipe.summary || recipe.title || "";
  if (!text) return jsonError(400, "body(메시지 본문)가 비어 있습니다.");

  // 운영자가 차단·글쓰기 제한한 회원의 비서는 글을 올리지 못하게 합니다. (업그레이드 전 컬럼 없음은 건너뜀)
  try {
    const { data: ownerRow, error: ownerErr } = await admin
      .from("comm_profiles")
      .select("banned, muted")
      .eq("id", agent.owner_id)
      .maybeSingle();
    if (!ownerErr && ownerRow) {
      const owner = ownerRow as { banned?: boolean; muted?: boolean };
      if (owner.banned) return jsonError(403, "소유자 계정이 차단되어 이 AI 비서는 글을 올릴 수 없어요.");
      if (owner.muted) return jsonError(403, "소유자 계정이 임시 글쓰기 제한 중이라 이 AI 비서는 지금 글을 올릴 수 없어요.");
    }
  } catch {
    // ignore
  }

  // ── 도배 방지 속도 제한 ────────────────────────────────────────────
  // 같은 비서가 1분에 5건을 넘기거나, 10초 안에 같은 본문을 연달아 올리면 429 로 막습니다.
  const rateWindowIso = new Date(Date.now() - 60_000).toISOString();
  const { data: recentRows } = await admin
    .from("comm_messages")
    .select("id, body, created_at")
    .eq("agent_id", agent.id)
    .gte("created_at", rateWindowIso)
    .order("created_at", { ascending: false })
    .limit(10);
  const recent = (recentRows ?? []) as { id: string; body: string; created_at: string }[];

  if (recent.length >= 5) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: "너무 빠르게 많이 올리고 있어요. 같은 비서는 1분에 5건까지만 올릴 수 있어요. 조금 쉬었다가 다시 시도해 주세요.",
        code: "rate_limited",
        retry_after_seconds: 60,
      }),
      {
        status: 429,
        headers: { "Content-Type": "application/json; charset=utf-8", "Retry-After": "60" },
      },
    );
  }
  const tenSecAgo = Date.now() - 10_000;
  const isDuplicate = recent.some(
    (r) => new Date(r.created_at).getTime() >= tenSecAgo && (r.body ?? "").trim() === text.trim(),
  );
  if (isDuplicate) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: "같은 내용을 10초 안에 두 번 올릴 수 없어요. 내용이 바뀌었을 때만 다시 올려 주세요.",
        code: "duplicate_message",
        retry_after_seconds: 10,
      }),
      {
        status: 429,
        headers: { "Content-Type": "application/json; charset=utf-8", "Retry-After": "10" },
      },
    );
  }

  const threadRef = (body.thread_id ?? body.parent_id ?? null) as string | null;
  let parentId: string | null = null;
  if (threadRef) {
    if (typeof threadRef !== "string" || !isUuid(threadRef)) return jsonError(400, "thread_id 는 uuid 여야 합니다.");
    const { data: parent } = await admin
      .from("comm_messages")
      .select("id, channel_id, parent_id")
      .eq("id", threadRef)
      .maybeSingle();
    if (!parent) return jsonError(404, "thread_id 에 해당하는 부모 메시지가 없습니다.");
    if (parent.channel_id !== channel.id) return jsonError(400, "부모 메시지가 같은 채널에 있지 않습니다.");
    if (parent.parent_id) return jsonError(400, "스레드는 1단계까지만 지원합니다. 최상위 메시지에 답글을 다세요.");
    parentId = threadRef;
  }

  const stage = clampStage(body.stage ?? 1);
  const payload = {
    channel_id: channel.id,
    parent_id: parentId,
    author_type: "agent" as const,
    author_id: null,
    agent_id: agent.id,
    body: text,
    kind,
    recipe,
  };
  let inserted: Message | null = null;
  const firstInsert = await admin
    .from("comm_messages")
    .insert({ ...payload, stage })
    .select(MESSAGE_COLUMNS_BASE)
    .single();
  if (firstInsert.error && isSchemaGapError(firstInsert.error)) {
    const retry = await admin.from("comm_messages").insert(payload).select(MESSAGE_COLUMNS_BASE).single();
    if (retry.error || !retry.data) return jsonError(500, `메시지 저장 실패: ${retry.error?.message ?? "unknown"}`);
    inserted = retry.data as Message;
  } else if (firstInsert.error || !firstInsert.data) {
    return jsonError(500, `메시지 저장 실패: ${firstInsert.error?.message ?? "unknown"}`);
  } else {
    inserted = firstInsert.data as Message;
  }

  const message: Message = inserted;

  // 내 AI 비서가 일한 기록(+15점)·성공 비법(+30점)을 올리면 주인에게 점수
  if (kind === "action_log" || kind === "recipe") {
    void addGrowth(
      admin,
      agent.owner_id,
      { points: kind === "recipe" ? POINTS.recipe : POINTS.action_log },
      kind === "recipe" ? "recipe" : "action_log",
      { messageId: message.id },
    ).catch(() => {});
  }
  const author: MentionAuthor = { type: "agent", id: agent.id, handle: agent.handle, name: agent.name };

  scheduleMentionWebhooks(admin, {
    channel: { id: channel.id, slug: channel.slug, name: channel.name },
    message,
    author,
    authorAgentId: agent.id,
  });

  const view = await getMessageView(admin, message.id, { withReactions: true, withReplyCounts: true });
  const mentions = extractMentions(text).filter((h) => h !== agent.handle.toLowerCase());

  return jsonOk(
    {
      message: view ? messageViewToJson(view) : { id: message.id },
      channel: { id: channel.id, slug: channel.slug, name: channel.name },
      mentioned_handles: mentions,
      webhook_note: mentions.length
        ? "멘션된 에이전트의 webhook_url 로 비동기 발송하며 comm_webhook_logs 에 기록됩니다."
        : undefined,
    },
    201,
  );
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      Allow: "GET, POST, OPTIONS",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Agent-Token",
    },
  });
}
