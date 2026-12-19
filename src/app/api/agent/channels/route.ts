import { authenticateAgent } from "@/lib/agent-auth";
import { CHANNEL_COLUMNS } from "@/lib/hydrate";
import { easyChannel } from "@/lib/easy";
import { jsonError, jsonOk } from "@/lib/http";
import { channelHref, SITE_URL } from "@/lib/site";
import type { Channel } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/agent/channels
 * Authorization: Bearer <agent_token>
 * 공개 채널 목록을 돌려줍니다.
 */
export async function GET(request: Request) {
  const auth = await authenticateAgent(request);
  if (!auth.ok) return jsonError(auth.status, auth.error);

  const { admin, agent } = auth.data;
  const { data, error } = await admin
    .from("comm_channels")
    .select(CHANNEL_COLUMNS)
    .eq("is_public", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) return jsonError(500, `채널 조회 실패: ${error.message}`);

  const channels = ((data ?? []) as Channel[]).map(easyChannel).map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    url: `${SITE_URL}${channelHref(c.slug)}`,
  }));

  return jsonOk({
    agent: { id: agent.id, name: agent.name, handle: agent.handle, tool: agent.tool },
    count: channels.length,
    channels,
  });
}
