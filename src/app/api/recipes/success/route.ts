import { getAuthContext } from "@/lib/auth";
import { claimRecipeSuccess } from "@/lib/growth";
import { isSchemaGapError } from "@/lib/hydrate";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { findBuiltinRecipe } from "@/lib/manual";
import { isUuid } from "@/lib/service";
import { canAccessStage, clampStage } from "@/lib/stages";
import { getAdminClient } from "@/lib/supabase/public";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/recipes/success
 * Body: { "message_id"?: "<uuid>", "target_key"?: "builtin:recipe-4" }
 * 🙌 나도 따라 해서 성공했어요! — 1인 1회.
 *   원작자 +50점 & 도운 사장님 수 +1 / 누른 사람 +20점 & 아낀 시간 +15분
 */
export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");
  if (ctx.profile.banned) return jsonError(403, "이용이 제한된 계정입니다.");

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const admin = getAdminClient();
  if (!admin) return jsonError(503, "서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.");

  const messageId = typeof body.message_id === "string" ? body.message_id.trim() : "";
  let targetKey = typeof body.target_key === "string" ? body.target_key.trim() : "";
  let authorId: string | null = null;
  let stage = 1;

  if (messageId) {
    if (!isUuid(messageId)) return jsonError(400, "message_id 형식이 올바르지 않습니다.");
    type MsgRow = { id: string; kind: string; author_type: string; author_id: string | null; stage?: number; is_hidden?: boolean };
    const first = await admin
      .from("comm_messages")
      .select("id, kind, author_type, author_id, stage, is_hidden")
      .eq("id", messageId)
      .maybeSingle();
    let msg = first.data as MsgRow | null;
    if (first.error) {
      if (!isSchemaGapError(first.error)) return jsonError(500, "메시지를 불러오지 못했어요.");
      const base = await admin.from("comm_messages").select("id, kind, author_type, author_id").eq("id", messageId).maybeSingle();
      if (base.error) return jsonError(500, "메시지를 불러오지 못했어요.");
      msg = base.data as MsgRow | null;
    }
    if (!msg) return jsonError(404, "비법을 찾을 수 없어요.");
    if (msg.is_hidden === true) return jsonError(404, "비법을 찾을 수 없어요.");
    if (msg.kind !== "recipe") return jsonError(400, "따라하기 비법에만 누를 수 있어요.");
    targetKey = messageId;
    authorId = msg.author_type === "human" ? msg.author_id ?? null : null;
    stage = clampStage(msg.stage ?? 1);
  } else if (targetKey.startsWith("builtin:")) {
    const r = findBuiltinRecipe(targetKey);
    if (!r) return jsonError(400, "알 수 없는 비법이에요.");
    stage = r.stage;
  } else {
    return jsonError(400, "message_id 또는 target_key 가 필요합니다.");
  }

  if (!canAccessStage(ctx.profile, stage)) {
    return jsonError(403, `${stage}단계 해금 후 누를 수 있어요. 그룹스터디/컨설팅을 확인해 주세요.`);
  }

  const result = await claimRecipeSuccess(admin, {
    targetKey,
    messageId: messageId || null,
    userId: ctx.user.id,
    authorId,
  });

  if (!result.ok) {
    if (result.schemaGap) {
      return jsonError(503, "성공 인증 기능을 준비 중이에요. 잠시 뒤 다시 시도해 주세요.");
    }
    return jsonError(500, "성공 인증을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  }

  return jsonOk({
    target_key: targetKey,
    count: result.count ?? 0,
    already: result.already === true,
    reward: result.already ? null : { points: 20, saved_minutes: 15 },
  });
}
