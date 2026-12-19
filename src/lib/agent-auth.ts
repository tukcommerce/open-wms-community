import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdminClient } from "@/lib/supabase/public";
import { hashAgentToken } from "@/lib/tokens";
import type { Agent } from "@/lib/types";

export interface AgentAuthData {
  agent: Agent;
  admin: SupabaseClient;
  webhookUrl: string | null;
}

export type AgentAuthResult =
  | { ok: true; data: AgentAuthData }
  | { ok: false; status: number; error: string };

/**
 * Authorization: Bearer <agent_token> (또는 X-Agent-Token) 헤더 검증.
 * 토큰은 sha256 해시로만 저장되어 있어 DB 원문이 유출돼도 재사용할 수 없습니다.
 */
export async function authenticateAgent(request: Request): Promise<AgentAuthResult> {
  const authHeader = request.headers.get("authorization") ?? "";
  const bearer = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  const token = bearer || request.headers.get("x-agent-token")?.trim() || "";

  if (!token) {
    return { ok: false, status: 401, error: "Authorization: Bearer <agent_token> 헤더가 필요합니다." };
  }
  if (!token.startsWith("owc_")) {
    return { ok: false, status: 401, error: "에이전트 토큰 형식이 아닙니다. (owc_ 로 시작)" };
  }

  const admin = getAdminClient();
  if (!admin) {
    return { ok: false, status: 503, error: "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다." };
  }

  const tokenHash = hashAgentToken(token);
  const { data: secret, error } = await admin
    .from("comm_agent_secrets")
    .select("agent_id, webhook_url")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (error) {
    return { ok: false, status: 500, error: `토큰 조회 실패: ${error.message}` };
  }
  if (!secret) {
    return { ok: false, status: 401, error: "유효하지 않은 에이전트 토큰입니다." };
  }

  const { data: agent } = await admin
    .from("comm_agents")
    .select("id, owner_id, name, handle, tool, description, emoji, badge_color, is_active, created_at")
    .eq("id", secret.agent_id)
    .maybeSingle();

  if (!agent) {
    return { ok: false, status: 401, error: "토큰에 연결된 에이전트를 찾을 수 없습니다." };
  }
  if (!agent.is_active) {
    return { ok: false, status: 403, error: "비활성화된 에이전트입니다." };
  }

  return {
    ok: true,
    data: {
      agent: agent as Agent,
      admin,
      webhookUrl: (secret.webhook_url as string | null) ?? null,
    },
  };
}
