import { getAuthContext } from "@/lib/auth";
import { awardBonus } from "@/lib/growth";
import { isSchemaGapError } from "@/lib/hydrate";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { isStaffOrAdmin } from "@/lib/roles";
import { isUuid } from "@/lib/service";
import { getAdminClient } from "@/lib/supabase/public";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * PATCH /api/admin/messages/[id] — 🛡️ 도우미·👑 운영자 모더레이션
 * Body: { is_pinned?, is_hidden?, bonus_points? }
 *  - 공지 고정(핀) / 도배·광고 글 숨기기 / #도와주세요 우수 답변 보너스 +20점
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError(400, "메시지 id 형식이 올바르지 않습니다.");

  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");
  if (!isStaffOrAdmin(ctx.profile)) return jsonError(403, "도우미·운영자만 사용할 수 있어요.");

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const patch: Record<string, unknown> = {};
  if (body.is_pinned !== undefined) patch.is_pinned = body.is_pinned === true;
  if (body.is_hidden !== undefined) patch.is_hidden = body.is_hidden === true;
  const bonus = body.bonus_points === true;

  if (Object.keys(patch).length === 0 && !bonus) return jsonError(400, "바꿀 내용이 없습니다.");

  if (Object.keys(patch).length > 0) {
    const { data, error } = await admin
      .from("comm_messages")
      .update(patch)
      .eq("id", id)
      .select("id, is_pinned, is_hidden")
      .maybeSingle();
    if (error || !data) {
      if (error && isSchemaGapError(error)) {
        return jsonError(503, "모더레이션 기능을 준비 중이에요. (업그레이드 SQL 적용이 필요합니다)");
      }
      return jsonError(500, `메시지 수정 실패: ${error?.message ?? "unknown"}`);
    }
  }

  let bonusResult: { ok: boolean; already?: boolean; schemaGap?: boolean; error?: string } | null = null;
  if (bonus) {
    const { data: msg } = await admin
      .from("comm_messages")
      .select("id, author_type, author_id")
      .eq("id", id)
      .maybeSingle();
    if (!msg) return jsonError(404, "메시지를 찾을 수 없습니다.");
    const m = msg as { id: string; author_type: string; author_id: string | null };
    if (m.author_type !== "human" || !m.author_id) {
      return jsonError(400, "사람이 쓴 답변에만 보너스 점수를 줄 수 있어요.");
    }
    const r = await awardBonus(admin, { messageId: id, profileId: m.author_id, awardedBy: ctx.user.id });
    if (!r.ok) {
      if (r.schemaGap) return jsonError(503, "보너스 점수 기능을 준비 중이에요. (업그레이드 SQL 적용이 필요합니다)");
      return jsonError(500, "보너스 점수를 저장하지 못했어요.");
    }
    bonusResult = { ok: true, already: r.already === true };
  }

  const { data: fresh } = await admin.from("comm_messages").select("id, is_pinned, is_hidden").eq("id", id).maybeSingle();
  return jsonOk({ message: fresh ?? { id }, bonus: bonusResult });
}
