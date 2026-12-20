import { getAuthContext } from "@/lib/auth";
import { addGrowth } from "@/lib/growth";
import { isSchemaGapError, normalizeProfile, PROFILE_COLUMNS } from "@/lib/hydrate";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { isStaffOrAdmin } from "@/lib/roles";
import { isUuid } from "@/lib/service";
import { clampStage } from "@/lib/stages";
import { getAdminClient } from "@/lib/supabase/public";
import type { Profile, UserRole } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * PATCH /api/admin/members/[id] — 운영자(/admin) 원클릭 회원 관리
 * admin: role(도우미 임명/해제 포함) · unlocked_stage(1~8) · program_badge · points_delta · muted · banned
 * staff: muted (임시 글쓰기 제한)만
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError(400, "회원 id 형식이 올바르지 않습니다.");

  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");
  if (!isStaffOrAdmin(ctx.profile)) return jsonError(403, "도우미·운영자만 사용할 수 있어요.");

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const isOperator = ctx.profile.role === "admin";
  const patch: Record<string, unknown> = {};
  let pointsDelta = 0;

  if (body.role !== undefined) {
    if (!isOperator) return jsonError(403, "도우미 임명·해제는 운영자만 할 수 있어요.");
    if (body.role !== "member" && body.role !== "staff" && body.role !== "admin") {
      return jsonError(400, "역할 값이 올바르지 않습니다.");
    }
    patch.role = body.role as UserRole;
  }
  if (body.unlocked_stage !== undefined) {
    if (!isOperator) return jsonError(403, "해금 단계 변경은 운영자만 할 수 있어요.");
    const n = Number(body.unlocked_stage);
    if (!Number.isFinite(n) || n < 1 || n > 8) return jsonError(400, "해금 단계는 1~8 사이여야 합니다.");
    patch.unlocked_stage = clampStage(n);
  }
  if (body.program_badge !== undefined) {
    if (!isOperator) return jsonError(403, "배지 부여는 운영자만 할 수 있어요.");
    const raw = typeof body.program_badge === "string" ? body.program_badge.trim().slice(0, 40) : "";
    patch.program_badge = raw || null;
  }
  if (body.points_delta !== undefined) {
    if (!isOperator) return jsonError(403, "포인트 지급·차감은 운영자만 할 수 있어요.");
    const n = Number(body.points_delta);
    if (!Number.isFinite(n) || Math.trunc(n) === 0 || Math.abs(n) > 10000) {
      return jsonError(400, "포인트는 -10000 ~ 10000 사이 정수로 입력해 주세요.");
    }
    pointsDelta = Math.trunc(n);
  }
  if (body.muted !== undefined) {
    patch.muted = body.muted === true;
  }
  if (body.banned !== undefined) {
    if (!isOperator) return jsonError(403, "회원 차단은 운영자만 할 수 있어요.");
    patch.banned = body.banned === true;
  }

  if (Object.keys(patch).length === 0 && pointsDelta === 0) {
    return jsonError(400, "바꿀 내용이 없습니다.");
  }

  // 마지막 운영자는 스스로를 해제/차단할 수 없게 보호
  if (isOperator && id === ctx.user.id && (patch.role === "member" || patch.role === "staff" || patch.banned === true)) {
    const { data: admins } = await admin.from("comm_profiles").select("id").eq("role", "admin");
    if ((admins ?? []).length <= 1) {
      return jsonError(400, "마지막 운영자는 역할을 해제하거나 차단할 수 없어요.");
    }
  }

  if (Object.keys(patch).length > 0) {
    const { data, error } = await admin
      .from("comm_profiles")
      .update(patch)
      .eq("id", id)
      .select(PROFILE_COLUMNS)
      .single();
    if (error || !data) {
      if (error && isSchemaGapError(error)) {
        return jsonError(503, "회원 관리 기능을 준비 중이에요. (업그레이드 SQL 적용이 필요합니다)");
      }
      return jsonError(500, `회원 정보 저장 실패: ${error?.message ?? "unknown"}`);
    }
  }

  if (pointsDelta !== 0) {
    const granted = await addGrowth(admin, id, { points: pointsDelta }, "admin_adjust", { createdBy: ctx.user.id });
    if (!granted) return jsonError(503, "포인트 기능을 준비 중이에요. (업그레이드 SQL 적용이 필요합니다)");
  }

  const { data: fresh, error: freshErr } = await admin
    .from("comm_profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (freshErr || !fresh) return jsonOk({ profile: { id } });
  return jsonOk({ profile: normalizeProfile(fresh as Partial<Profile>), points_delta: pointsDelta });
}
