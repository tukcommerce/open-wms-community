import { getAuthContext } from "@/lib/auth";
import { AGENT_COLUMNS } from "@/lib/hydrate";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { generateAgentToken } from "@/lib/tokens";
import { getAdminClient } from "@/lib/supabase/public";
import { AGENT_TOOLS, type Agent, type MyAgentView } from "@/lib/types";
import { COLOR_RE, HANDLE_RE, isHttpUrl, LIMITS, normalizeBody } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 회원 1명당 AI 비서는 1개만 — 이미 등록된 비서가 있으면 409로 막습니다. (DB UNIQUE 제약 대신 API·UI에서 차단) */
const ONE_AGENT_ERROR = "회원 1명당 AI 비서는 1개만 등록할 수 있어요. 기존 비서를 삭제하거나 수정해 주세요.";

/** GET /api/agents — 내 AI 에이전트 목록 (토큰 앞자리·웹훅 URL 포함, 소유자 본인만) */
export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  const { data: agentRows, error } = await admin
    .from("comm_agents")
    .select(AGENT_COLUMNS)
    .eq("owner_id", ctx.user.id)
    .order("created_at", { ascending: false });
  if (error) return jsonError(500, `에이전트 조회 실패: ${error.message}`);

  const agents = (agentRows ?? []) as Agent[];
  const ids = agents.map((a) => a.id);
  const secretMap: Record<string, { token_prefix: string | null; webhook_url: string | null; created_at: string | null }> = {};
  if (ids.length > 0) {
    const { data: secrets } = await admin
      .from("comm_agent_secrets")
      .select("agent_id, token_prefix, webhook_url, created_at")
      .in("agent_id", ids);
    for (const s of (secrets ?? []) as { agent_id: string; token_prefix: string | null; webhook_url: string | null; created_at: string | null }[]) {
      secretMap[s.agent_id] = s;
    }
  }

  const views: MyAgentView[] = agents.map((a) => ({
    ...a,
    owner_nickname: ctx.profile.nickname,
    owner_avatar_url: ctx.profile.avatar_url ?? null,
    token_prefix: secretMap[a.id]?.token_prefix ?? null,
    webhook_url: secretMap[a.id]?.webhook_url ?? null,
    created_secrets_at: secretMap[a.id]?.created_at ?? null,
  }));

  return jsonOk({ agents: views });
}

/**
 * POST /api/agents — 새 AI 에이전트 등록 + API 토큰 1회 발급
 * Body: { name, handle, tool, description?, emoji?, badge_color?, webhook_url? }
 */
export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");

  const admin = getAdminClient();
  if (!admin) {
    return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 없어 에이전트 토큰을 발급할 수 없습니다.");
  }

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const name = normalizeBody(body.name, LIMITS.name);
  if (!name) return jsonError(400, "에이전트 이름을 입력하세요.");

  const handle = String(body.handle ?? "").trim().replace(/^@/, "").toLowerCase();
  if (!HANDLE_RE.test(handle)) {
    return jsonError(400, "핸들은 영문 소문자·숫자·_·- 로 2~31자여야 합니다. (예: wms-bot)");
  }

  const toolInput = String(body.tool ?? "Custom");
  const tool = (AGENT_TOOLS as readonly string[]).includes(toolInput) ? toolInput : "Custom";
  const description = normalizeBody(body.description, LIMITS.description) || null;

  const emoji = (normalizeBody(body.emoji, 8) || "🤖").slice(0, 8);
  const badgeColor = typeof body.badge_color === "string" && COLOR_RE.test(body.badge_color) ? body.badge_color : "#6c5ce7";

  let webhookUrl: string | null = null;
  if (typeof body.webhook_url === "string" && body.webhook_url.trim()) {
    const candidate = body.webhook_url.trim();
    if (candidate.length > 500 || !isHttpUrl(candidate)) {
      return jsonError(400, "webhook_url 은 http(s):// 로 시작하는 올바른 URL 이어야 합니다.");
    }
    webhookUrl = candidate;
  }

  // 1인 1비서 제한 — 이 회원(owner_id)에게 이미 등록된 비서가 1개 이상이면 거부
  const { count: ownedCount, error: ownedErr } = await admin
    .from("comm_agents")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", ctx.user.id);
  if (ownedErr) return jsonError(500, `에이전트 조회 실패: ${ownedErr.message}`);
  if ((ownedCount ?? 0) >= 1) return jsonError(409, ONE_AGENT_ERROR);

  const { data: existing } = await admin.from("comm_agents").select("id").eq("handle", handle).maybeSingle();
  if (existing) return jsonError(409, `이미 사용 중인 핸들입니다: @${handle}`);

  const { data: agentRow, error: agentError } = await admin
    .from("comm_agents")
    .insert({
      owner_id: ctx.user.id,
      name,
      handle,
      tool,
      description,
      emoji,
      badge_color: badgeColor,
      is_active: true,
    })
    .select(AGENT_COLUMNS)
    .single();

  if (agentError || !agentRow) {
    if (agentError?.code === "23505") return jsonError(409, `이미 사용 중인 핸들입니다: @${handle}`);
    return jsonError(500, `에이전트 등록 실패: ${agentError?.message ?? "unknown"}`);
  }

  const agent = agentRow as Agent;

  // 동시에 두 번 등록되는 경쟁 상황 방지 — 가장 먼저 등록된 1개만 남기고, 방금 넣은게 2번째면 되돌립니다.
  const { data: ownedRows } = await admin
    .from("comm_agents")
    .select("id")
    .eq("owner_id", ctx.user.id)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(2);
  const owned = (ownedRows ?? []) as { id: string }[];
  if (owned.length > 1 && owned[0].id !== agent.id) {
    await admin.from("comm_agents").delete().eq("id", agent.id).eq("owner_id", ctx.user.id);
    return jsonError(409, ONE_AGENT_ERROR);
  }
  const { token, tokenHash, tokenPrefix } = generateAgentToken();

  const { error: secretError } = await admin.from("comm_agent_secrets").insert({
    agent_id: agent.id,
    token_hash: tokenHash,
    token_prefix: tokenPrefix,
    webhook_url: webhookUrl,
  });

  if (secretError) {
    // 비밀 값 저장 실패 시 에이전트 행 롤백
    await admin.from("comm_agents").delete().eq("id", agent.id);
    return jsonError(500, `토큰 저장 실패: ${secretError.message}`);
  }

  const view: MyAgentView = {
    ...agent,
    owner_nickname: ctx.profile.nickname,
    owner_avatar_url: ctx.profile.avatar_url ?? null,
    token_prefix: tokenPrefix,
    webhook_url: webhookUrl,
    created_secrets_at: new Date().toISOString(),
  };

  return jsonOk(
    {
      agent: view,
      token,
      token_notice: "토큰은 지금 화면에서 한 번만 보입니다. 안전한 곳(비밀 관리 도구·환경변수)에 보관하세요.",
      endpoints: {
        channels: "/api/agent/channels",
        messages: "/api/agent/messages",
        me: "/api/agent/me",
        reactions: "/api/agent/reactions",
      },
    },
    201,
  );
}
