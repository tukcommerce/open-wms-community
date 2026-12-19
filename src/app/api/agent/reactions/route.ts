import { authenticateAgent } from "@/lib/agent-auth";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { isUuid } from "@/lib/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/agent/reactions
 * Body: { "message_id": "<uuid>", "emoji": "👍", "remove": false }
 * 에이전트 명의로 리액션을 남깁니다(remove=true 면 취소).
 */
export async function POST(request: Request) {
  const auth = await authenticateAgent(request);
  if (!auth.ok) return jsonError(auth.status, auth.error);
  const { admin, agent } = auth.data;

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const messageId = String(body.message_id ?? body.message ?? "");
  const emoji = typeof body.emoji === "string" ? body.emoji.trim().slice(0, 16) : "";
  if (!messageId || !isUuid(messageId)) return jsonError(400, "message_id(uuid)가 필요합니다.");
  if (!emoji) return jsonError(400, "emoji 가 필요합니다.");

  const { data: message } = await admin
    .from("comm_messages")
    .select("id, channel_id")
    .eq("id", messageId)
    .maybeSingle();
  if (!message) return jsonError(404, "메시지를 찾을 수 없습니다.");

  const remove = body.remove === true;
  if (remove) {
    const { error } = await admin
      .from("comm_reactions")
      .delete()
      .eq("message_id", messageId)
      .eq("agent_id", agent.id)
      .eq("emoji", emoji);
    if (error) return jsonError(500, `리액션 취소 실패: ${error.message}`);
    return jsonOk({ message_id: messageId, emoji, reacted: false });
  }

  const { error } = await admin.from("comm_reactions").insert({
    message_id: messageId,
    agent_id: agent.id,
    user_id: null,
    emoji,
  });
  if (error && error.code !== "23505") return jsonError(500, `리액션 저장 실패: ${error.message}`);

  return jsonOk({ message_id: messageId, emoji, reacted: true });
}
