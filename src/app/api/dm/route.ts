import { getAuthContext } from "@/lib/auth";
import { countMemberDmUnread, DM_BODY_MAX, getMemberDmMessages, insertDm } from "@/lib/dm";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { getAdminClient } from "@/lib/supabase/public";
import { normalizeBody } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SQL_HINT =
  "쪽지 기능을 준비 중이에요. Supabase SQL Editor에서 supabase/upgrade-2026-12-20-avatar-dm.sql 을 실행해 주세요.";

/**
 * GET /api/dm — 로그인한 회원의 운영자 쪽지 대화 내역
 * 조회하면 운영자 답장을 읽음 처리(is_read_by_member = true)합니다.
 * ?peek=1 이면 읽음 처리 없이 안 읽은 답장 수만 돌려줍니다. (사이드바 배지용)
 */
export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  const url = new URL(request.url);
  if (url.searchParams.get("peek") === "1") {
    const peek = await countMemberDmUnread(admin, ctx.user.id);
    return jsonOk({ enabled: peek.enabled, unread: peek.unread });
  }

  const result = await getMemberDmMessages(admin, ctx.user.id, { markRead: true });
  return jsonOk({ enabled: result.enabled, messages: result.messages });
}

/** POST /api/dm — 운영자에게 새 쪽지 보내기 { "body": "…" } */
export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");
  if (ctx.profile.banned) return jsonError(403, "이용이 제한된 계정입니다.");

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const body = normalizeBody(parsed.body.body, DM_BODY_MAX);
  if (!body) return jsonError(400, "보낼 쪽지 내용을 적어 주세요.");

  const res = await insertDm(admin, {
    member_id: ctx.user.id,
    sender_id: ctx.user.id,
    sender_role: "member",
    body,
    is_read_by_member: true,
    is_read_by_admin: false,
  });
  if (!res.ok) {
    if (res.schemaGap) return jsonError(503, SQL_HINT);
    const msg = (res.error as { message?: string } | null)?.message ?? "unknown";
    return jsonError(500, `쪽지 저장 실패: ${msg}`);
  }

  return jsonOk({ message: res.message }, 201);
}
