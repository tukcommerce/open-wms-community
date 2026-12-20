import { getAuthContext } from "@/lib/auth";
import { hydrateMessages, selectMessages } from "@/lib/hydrate";
import { easyMessages } from "@/lib/easy";
import { jsonError, jsonOk } from "@/lib/http";
import { getMessageView, isUuid } from "@/lib/service";
import { getPublicClient } from "@/lib/supabase/public";
import type { Message } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/messages/[id] — 메시지 1건 + 스레드 답글 (실시간 갱신에도 사용) */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError(400, "메시지 id 형식이 올바르지 않습니다.");

  const ctx = await getAuthContext();
  const supabase = ctx?.supabase ?? getPublicClient();
  if (!supabase) return jsonError(503, "Supabase 가 설정되지 않았습니다.");

  const viewerId = ctx?.user.id ?? null;
  const message = await getMessageView(supabase, id, {
    viewerId,
    withReplyCounts: true,
    withReactions: true,
  });
  if (!message) return jsonError(404, "메시지를 찾을 수 없습니다.");

  const { data: replyRows, error } = await selectMessages((cols) =>
    supabase
      .from("comm_messages")
      .select(cols)
      .eq("parent_id", id)
      .order("created_at", { ascending: true })
      .limit(200),
  );

  if (error) return jsonError(500, `답글 조회 실패: ${(error as { message?: string }).message ?? "unknown"}`);

  const visibleReplies = ((replyRows ?? []) as Message[]).filter((r) => r.is_hidden !== true);
  const replies = easyMessages(
    await hydrateMessages(supabase, visibleReplies, {
      viewerId,
      withReactions: true,
    }),
  );

  return jsonOk({ message, replies });
}

/** DELETE /api/messages/[id] — 내가 쓴 사람 메시지 삭제 (RLS 로 본인 글만) */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return jsonError(400, "메시지 id 형식이 올바르지 않습니다.");

  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");

  const { data, error } = await ctx.supabase.from("comm_messages").delete().eq("id", id).select("id").maybeSingle();
  if (error) return jsonError(500, `삭제 실패: ${error.message}`);
  if (!data) return jsonError(403, "내가 쓴 메시지만 삭제할 수 있습니다.");

  return jsonOk({ deleted: data.id });
}
