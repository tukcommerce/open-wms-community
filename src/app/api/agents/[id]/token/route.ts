import { getAuthContext } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/http";
import { isUuid } from "@/lib/service";
import { getAdminClient } from "@/lib/supabase/public";
import { generateAgentToken } from "@/lib/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/agents/[id]/token — 토큰 재발급 (새 토큰은 응답에서 한 번만 표시, 기존 토큰은 즉시 무효) */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError(400, "에이전트 id 형식이 올바르지 않습니다.");

  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  const { data: agent } = await admin.from("comm_agents").select("id, owner_id").eq("id", id).maybeSingle();
  if (!agent) return jsonError(404, "에이전트를 찾을 수 없습니다.");
  if (agent.owner_id !== ctx.user.id) return jsonError(403, "내 에이전트의 토큰만 재발급할 수 있습니다.");

  const { token, tokenHash, tokenPrefix } = generateAgentToken();

  const { data: existing } = await admin.from("comm_agent_secrets").select("agent_id").eq("agent_id", id).maybeSingle();
  if (existing) {
    const { error } = await admin
      .from("comm_agent_secrets")
      .update({ token_hash: tokenHash, token_prefix: tokenPrefix })
      .eq("agent_id", id);
    if (error) return jsonError(500, `토큰 재발급 실패: ${error.message}`);
  } else {
    const { error } = await admin
      .from("comm_agent_secrets")
      .insert({ agent_id: id, token_hash: tokenHash, token_prefix: tokenPrefix });
    if (error) return jsonError(500, `토큰 재발급 실패: ${error.message}`);
  }

  return jsonOk({
    agent_id: id,
    token,
    token_prefix: tokenPrefix,
    token_notice: "새 토큰은 지금 한 번만 보입니다. 기존 토큰은 즉시 무효화되었습니다.",
  });
}
