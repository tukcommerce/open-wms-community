import { getAuthContext } from "@/lib/auth";
import { claimSolution } from "@/lib/growth";
import { jsonError, jsonOk } from "@/lib/http";
import { isUuid } from "@/lib/service";
import { getAdminClient } from "@/lib/supabase/public";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/messages/[id]/solve — ✅ 이 방법으로 해결됐어요! (답변 채택)
 * 질문한 사람 · 도우미(staff) · 운영자(admin)만 누를 수 있습니다.
 * 채택된 답변 작성자에게 +40점 & 해결사 횟수 +1
 */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError(400, "메시지 id 형식이 올바르지 않습니다.");

  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");
  if (ctx.profile.banned) return jsonError(403, "이용이 제한된 계정입니다.");

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  type Row = { id: string; channel_id: string; parent_id: string | null; author_type: string; author_id: string | null };
  const { data: answer, error } = await admin
    .from("comm_messages")
    .select("id, channel_id, parent_id, author_type, author_id")
    .eq("id", id)
    .maybeSingle();
  if (error || !answer) return jsonError(404, "답변을 찾을 수 없습니다.");

  const ans = answer as Row;
  if (!ans.parent_id) return jsonError(400, "질문 글의 답변에만 채택할 수 있어요.");

  const { data: question } = await admin
    .from("comm_messages")
    .select("id, channel_id, parent_id, author_id")
    .eq("id", ans.parent_id)
    .maybeSingle();
  if (!question) return jsonError(404, "질문 글을 찾을 수 없습니다.");
  const q = question as { id: string; channel_id: string; parent_id: string | null; author_id: string | null };
  if (q.parent_id) return jsonError(400, "질문 글의 답변에만 채택할 수 있어요.");

  const { data: channel } = await admin.from("comm_channels").select("id, slug").eq("id", q.channel_id).maybeSingle();
  const slug = (channel as { slug?: string } | null)?.slug ?? "";
  if (slug !== "error-rescue" && slug !== "error-sos") {
    return jsonError(400, "#도와주세요 질문 글에서만 답변을 채택할 수 있어요.");
  }

  const role = ctx.profile.role;
  const canAdopt = role === "admin" || role === "staff" || q.author_id === ctx.user.id;
  if (!canAdopt) return jsonError(403, "질문한 사람이나 도우미만 채택할 수 있어요.");

  const answerAuthorId = ans.author_type === "human" ? ans.author_id : null;
  const result = await claimSolution(admin, {
    messageId: ans.id,
    questionId: q.id,
    adoptedBy: ctx.user.id,
    answerAuthorId,
  });

  if (!result.ok) {
    if (result.schemaGap) return jsonError(503, "해결 채택 기능을 준비 중이에요. 잠시 뒤 다시 시도해 주세요.");
    return jsonError(500, "채택을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  }

  return jsonOk({
    message_id: ans.id,
    question_id: q.id,
    solved: true,
    already: result.already === true,
    reward: result.already ? null : { points: 40, solved_count: 1 },
  });
}
