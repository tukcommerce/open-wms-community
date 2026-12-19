import { getAuthContext } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/http";
import { isUuid } from "@/lib/service";
import { getAdminClient } from "@/lib/supabase/public";
import type { WebhookLog } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/agents/[id]/logs — 내 에이전트의 멘션 웹훅 발송 기록 최근 20건 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError(400, "에이전트 id 형식이 올바르지 않습니다.");

  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  const { data: agent } = await admin.from("comm_agents").select("id, owner_id").eq("id", id).maybeSingle();
  if (!agent) return jsonError(404, "에이전트를 찾을 수 없습니다.");
  if (agent.owner_id !== ctx.user.id) return jsonError(403, "내 에이전트의 로그만 볼 수 있습니다.");

  const { data, error } = await admin
    .from("comm_webhook_logs")
    .select("id, agent_id, message_id, channel_id, event, target_url, status, response_status, error, created_at, delivered_at")
    .eq("agent_id", id)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) return jsonError(500, `웹훅 로그 조회 실패: ${error.message}`);

  return jsonOk({ agent_id: id, logs: (data ?? []) as WebhookLog[] });
}
