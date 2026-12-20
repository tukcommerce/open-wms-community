import { getAuthContext } from "@/lib/auth";
import { AGENT_COLUMNS } from "@/lib/hydrate";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { isStaffOrAdmin } from "@/lib/roles";
import { isUuid } from "@/lib/service";
import { getAdminClient } from "@/lib/supabase/public";
import type { Agent } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * PATCH /api/admin/agents/[id] — 🛡️ 도우미·👑 운영자가 문제 AI 비서를 일시정지/다시 켜기
 * Body: { "is_active": false | true }
 * is_active=false 가 되면 해당 비서의 연결 키는 즉시 403 으로 막힙니다.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError(400, "에이전트 id 형식이 올바르지 않습니다.");

  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");
  if (!isStaffOrAdmin(ctx.profile)) return jsonError(403, "도우미·운영자만 사용할 수 있어요.");

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  if (typeof parsed.body.is_active !== "boolean") {
    return jsonError(400, "is_active(true/false)가 필요합니다.");
  }

  const { data, error } = await admin
    .from("comm_agents")
    .update({ is_active: parsed.body.is_active })
    .eq("id", id)
    .select(AGENT_COLUMNS)
    .maybeSingle();
  if (error || !data) return jsonError(404, "에이전트를 찾을 수 없습니다.");

  return jsonOk({ agent: data as Agent });
}
