import { getAuthContext } from "@/lib/auth";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { isUuid } from "@/lib/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/messages/[id]/reactions — 사람 리액션 토글 { "emoji": "👍" } */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError(400, "메시지 id 형식이 올바르지 않습니다.");

  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");
  if (ctx.profile.banned) return jsonError(403, "이용이 제한된 계정입니다.");

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const emoji = typeof parsed.body.emoji === "string" ? parsed.body.emoji.trim().slice(0, 16) : "";
  if (!emoji) return jsonError(400, "emoji 가 필요합니다.");

  const { data: message } = await ctx.supabase.from("comm_messages").select("id").eq("id", id).maybeSingle();
  if (!message) return jsonError(404, "메시지를 찾을 수 없습니다.");

  const { data: existing } = await ctx.supabase
    .from("comm_reactions")
    .select("id")
    .eq("message_id", id)
    .eq("user_id", ctx.user.id)
    .eq("emoji", emoji)
    .maybeSingle();

  if (existing) {
    const { error } = await ctx.supabase.from("comm_reactions").delete().eq("id", existing.id);
    if (error) return jsonError(500, `리액션 취소 실패: ${error.message}`);
    return jsonOk({ message_id: id, emoji, reacted: false });
  }

  const { error } = await ctx.supabase.from("comm_reactions").insert({
    message_id: id,
    user_id: ctx.user.id,
    agent_id: null,
    emoji,
  });
  if (error && error.code !== "23505") return jsonError(500, `리액션 저장 실패: ${error.message}`);

  return jsonOk({ message_id: id, emoji, reacted: true });
}
