import { getAuthContext } from "@/lib/auth";
import { DM_BODY_MAX, getAdminDmThreads, getAdminThreadMessages, insertDm } from "@/lib/dm";
import { isSchemaGapError } from "@/lib/hydrate";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { isStaffOrAdmin } from "@/lib/roles";
import { isUuid } from "@/lib/service";
import { getAdminClient } from "@/lib/supabase/public";
import { normalizeBody } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SQL_HINT =
  "쪽지 기능을 준비 중이에요. Supabase SQL Editor에서 supabase/upgrade-2026-12-20-avatar-dm.sql 을 실행해 주세요.";

/**
 * GET /api/admin/dm — 운영자·도우미 전용
 *  · 기본: 회원별 쪽지 스레드 목록(최근 메시지·안 읽은 수 포함)
 *  · ?member_id=<uuid>: 특정 회원과의 대화 내역 (조회 시 is_read_by_admin = true)
 */
export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");
  if (!isStaffOrAdmin(ctx.profile)) return jsonError(403, "운영자·도우미만 사용할 수 있어요.");

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  const url = new URL(request.url);
  const memberId = (url.searchParams.get("member_id") ?? "").trim();
  if (memberId) {
    if (!isUuid(memberId)) return jsonError(400, "member_id 형식이 올바르지 않습니다.");
    const result = await getAdminThreadMessages(admin, memberId);
    return jsonOk({ enabled: result.enabled, member: result.member, messages: result.messages });
  }

  const list = await getAdminDmThreads(admin);
  const totalUnread = list.threads.reduce((n, t) => n + t.unread_count, 0);
  return jsonOk({ enabled: list.enabled, threads: list.threads, total_unread: totalUnread });
}

/** POST /api/admin/dm — 회원에게 답장 보내기 { "member_id": "<uuid>", "body": "…" } */
export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");
  if (!isStaffOrAdmin(ctx.profile)) return jsonError(403, "운영자·도우미만 사용할 수 있어요.");

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const memberId = typeof parsed.body.member_id === "string" ? parsed.body.member_id.trim() : "";
  if (!isUuid(memberId)) return jsonError(400, "member_id 형식이 올바르지 않습니다.");
  const body = normalizeBody(parsed.body.body, DM_BODY_MAX);
  if (!body) return jsonError(400, "보낼 쪽지 내용을 적어 주세요.");

  const { data: member, error: memberErr } = await admin
    .from("comm_profiles")
    .select("id")
    .eq("id", memberId)
    .maybeSingle();
  if (memberErr) {
    if (isSchemaGapError(memberErr)) return jsonError(503, "회원 정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.");
    return jsonError(500, "회원 정보를 불러오지 못했어요.");
  }
  if (!member) return jsonError(404, "회원을 찾을 수 없습니다.");

  const res = await insertDm(admin, {
    member_id: memberId,
    sender_id: ctx.user.id,
    sender_role: "admin",
    body,
    is_read_by_admin: true,
    is_read_by_member: false,
  });
  if (!res.ok) {
    if (res.schemaGap) return jsonError(503, SQL_HINT);
    const msg = (res.error as { message?: string } | null)?.message ?? "unknown";
    return jsonError(500, `쪽지 저장 실패: ${msg}`);
  }

  return jsonOk({ message: res.message }, 201);
}
