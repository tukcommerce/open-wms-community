import { getAuthContext } from "@/lib/auth";
import { isSchemaGapError } from "@/lib/hydrate";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { isStaffOrAdmin } from "@/lib/roles";
import { clampStage, mergeStageRules, STAGES } from "@/lib/stages";
import { getAdminClient, getPublicClient } from "@/lib/supabase/public";
import type { StageAccess, StageRule } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/stages — 1~8단계 현재 정책 (운영자 설정 + 기본값 병합) */
export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");
  if (!isStaffOrAdmin(ctx.profile)) return jsonError(403, "도우미·운영자만 볼 수 있어요.");

  const supa = getPublicClient();
  if (!supa) return jsonOk({ stages: STAGES });
  const { data, error } = await supa
    .from("comm_stage_rules")
    .select("stage, name, summary, access, updated_at")
    .order("stage", { ascending: true });
  if (error || !data) return jsonOk({ stages: STAGES });
  return jsonOk({ stages: mergeStageRules(data as Partial<StageRule>[]) });
}

/** PATCH /api/admin/stages — 단계별 이름·설명·열림 방식(무료/유료·패스/유료·컨설팅) 관리 (운영자만) */
export async function PATCH(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");
  if (ctx.profile.role !== "admin") return jsonError(403, "단계(트랙) 관리 정책은 운영자만 바꿀 수 있어요.");

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const stage = clampStage(body.stage);
  if (Number(body.stage) !== stage) return jsonError(400, "단계는 1~8 사이여야 합니다.");
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 60) : "";
  const summary = typeof body.summary === "string" ? body.summary.trim().slice(0, 200) : "";
  const access = body.access as StageAccess;
  if (!name) return jsonError(400, "단계 이름을 입력해 주세요.");
  if (!summary) return jsonError(400, "이 단계에서 새로 열리는 것을 입력해 주세요.");
  if (access !== "free" && access !== "pass" && access !== "consulting") {
    return jsonError(400, "열림 방식이 올바르지 않습니다.");
  }

  const { error } = await admin
    .from("comm_stage_rules")
    .upsert({ stage, name, summary, access, updated_at: new Date().toISOString() }, { onConflict: "stage" });
  if (error) {
    if (isSchemaGapError(error)) {
      return jsonError(503, "단계 관리 기능을 준비 중이에요. (업그레이드 SQL 적용이 필요합니다)");
    }
    return jsonError(500, `단계 설정 저장 실패: ${error.message}`);
  }

  const { data } = await admin
    .from("comm_stage_rules")
    .select("stage, name, summary, access, updated_at")
    .order("stage", { ascending: true });
  return jsonOk({ stages: mergeStageRules((data ?? []) as Partial<StageRule>[]) });
}
