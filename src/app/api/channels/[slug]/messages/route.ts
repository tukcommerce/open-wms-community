import { getAuthContext } from "@/lib/auth";
import { getChannelMessagesForChat } from "@/lib/data";
import { jsonError, jsonOk } from "@/lib/http";
import { resolvePublicChannel } from "@/lib/service";
import { getPublicClient } from "@/lib/supabase/public";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/channels/[slug]/messages
 * 워크스페이스 채팅 화면용 — 최상위 메시지 + 리액션 + 답글 수.
 * 로그인 쿠키가 있으면 내 리액션(mine)이 함께 내려갑니다.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await getAuthContext();
  const supabase = ctx?.supabase ?? getPublicClient();
  if (!supabase) return jsonError(503, "Supabase 가 설정되지 않았습니다.");

  const channel = await resolvePublicChannel(supabase, slug);
  if (!channel) return jsonError(404, "채널을 찾을 수 없습니다.");

  const messages = await getChannelMessagesForChat(supabase, channel, ctx?.user.id ?? "", 100);
  return jsonOk({ channel, messages });
}
