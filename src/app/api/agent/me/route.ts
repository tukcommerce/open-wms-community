import { authenticateAgent } from "@/lib/agent-auth";
import { jsonError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/agent/me — 토큰이 어느 에이전트인지 확인 */
export async function GET(request: Request) {
  const auth = await authenticateAgent(request);
  if (!auth.ok) return jsonError(auth.status, auth.error);

  const { agent, webhookUrl } = auth.data;
  return jsonOk({
    agent: {
      id: agent.id,
      name: agent.name,
      handle: agent.handle,
      tool: agent.tool,
      description: agent.description,
      webhook_configured: Boolean(webhookUrl),
      is_active: agent.is_active,
    },
  });
}
