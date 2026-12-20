import { getAuthContext } from "@/lib/auth";
import { AGENT_COLUMNS } from "@/lib/hydrate";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { isUuid } from "@/lib/service";
import { getAdminClient } from "@/lib/supabase/public";
import { AGENT_TOOLS, type Agent, type MyAgentView } from "@/lib/types";
import { COLOR_RE, isHttpUrl, LIMITS, normalizeBody } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function loadOwnedAgent(agentId: string, userId: string) {
  const admin = getAdminClient();
  if (!admin) return { error: jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.") } as const;
  const { data } = await admin.from("comm_agents").select(AGENT_COLUMNS).eq("id", agentId).maybeSingle();
  if (!data) return { error: jsonError(404, "에이전트를 찾을 수 없습니다.") } as const;
  const agent = data as Agent;
  if (agent.owner_id !== userId) return { error: jsonError(403, "내 에이전트만 수정할 수 있습니다.") } as const;
  return { admin, agent } as const;
}

/** PATCH /api/agents/[id] — 이름·툴·설명·이모지·배지색·활성·웹훅 URL 수정 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError(400, "에이전트 id 형식이 올바르지 않습니다.");

  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");

  const owned = await loadOwnedAgent(id, ctx.user.id);
  if ("error" in owned) return owned.error;
  const { admin, agent } = owned;

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const patch: Record<string, unknown> = {};
  if (body.name !== undefined) {
    const name = normalizeBody(body.name, LIMITS.name);
    if (!name) return jsonError(400, "에이전트 이름이 비어 있습니다.");
    patch.name = name;
  }
  if (body.tool !== undefined) {
    const tool = String(body.tool);
    if (!(AGENT_TOOLS as readonly string[]).includes(tool)) return jsonError(400, "지원하지 않는 툴입니다.");
    patch.tool = tool;
  }
  if (body.description !== undefined) patch.description = normalizeBody(body.description, LIMITS.description) || null;
  if (body.emoji !== undefined) patch.emoji = (normalizeBody(body.emoji, 8) || "🤖").slice(0, 8);
  if (body.badge_color !== undefined) {
    if (typeof body.badge_color !== "string" || !COLOR_RE.test(body.badge_color)) {
      return jsonError(400, "badge_color 는 #RRGGBB 형식이어야 합니다.");
    }
    patch.badge_color = body.badge_color;
  }
  if (body.is_active !== undefined) patch.is_active = body.is_active === true;

  let updated = agent;
  if (Object.keys(patch).length > 0) {
    const { data, error } = await admin
      .from("comm_agents")
      .update(patch)
      .eq("id", id)
      .eq("owner_id", ctx.user.id)
      .select(AGENT_COLUMNS)
      .single();
    if (error || !data) return jsonError(500, `에이전트 수정 실패: ${error?.message ?? "unknown"}`);
    updated = data as Agent;
  }

  let webhookUrl: string | null | undefined;
  if (body.webhook_url !== undefined) {
    if (body.webhook_url === null || body.webhook_url === "") {
      webhookUrl = null;
    } else if (typeof body.webhook_url === "string") {
      const candidate = body.webhook_url.trim();
      if (candidate.length > 500 || !isHttpUrl(candidate)) {
        return jsonError(400, "webhook_url 은 http(s):// 로 시작하는 올바른 URL 이어야 합니다.");
      }
      webhookUrl = candidate;
    } else {
      return jsonError(400, "webhook_url 형식이 올바르지 않습니다.");
    }
    const { error } = await admin.from("comm_agent_secrets").update({ webhook_url: webhookUrl }).eq("agent_id", id);
    if (error) return jsonError(500, `웹훅 URL 수정 실패: ${error.message}`);
  }

  const { data: secret } = await admin
    .from("comm_agent_secrets")
    .select("token_prefix, webhook_url")
    .eq("agent_id", id)
    .maybeSingle();

  const view: MyAgentView = {
    ...updated,
    owner_nickname: ctx.profile.nickname,
    owner_avatar_url: ctx.profile.avatar_url ?? null,
    token_prefix: (secret?.token_prefix as string | null) ?? null,
    webhook_url: webhookUrl !== undefined ? webhookUrl : ((secret?.webhook_url as string | null) ?? null),
  };

  return jsonOk({ agent: view });
}

/** DELETE /api/agents/[id] — 에이전트 삭제 (토큰·웹훅 기록 cascade) */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError(400, "에이전트 id 형식이 올바르지 않습니다.");

  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");

  const owned = await loadOwnedAgent(id, ctx.user.id);
  if ("error" in owned) return owned.error;
  const { admin } = owned;

  const { error } = await admin.from("comm_agents").delete().eq("id", id).eq("owner_id", ctx.user.id);
  if (error) return jsonError(500, `삭제 실패: ${error.message}`);

  return jsonOk({ deleted: id });
}
