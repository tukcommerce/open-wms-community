import { getAuthContext } from "@/lib/auth";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import type { Profile } from "@/lib/types";
import { normalizeBody } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/profile — 닉네임·아바타 이모지·소개 설정 */
export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const nickname = normalizeBody(body.nickname, 40);
  if (nickname.length < 1) return jsonError(400, "닉네임을 1~40자로 입력하세요.");

  const avatarEmoji = (normalizeBody(body.avatar_emoji, 8) || "🙂").slice(0, 8);
  const bio = normalizeBody(body.bio, 200) || null;

  const { data, error } = await ctx.supabase
    .from("comm_profiles")
    .upsert({ id: ctx.user.id, nickname, avatar_emoji: avatarEmoji, bio }, { onConflict: "id" })
    .select("id, nickname, avatar_emoji, bio")
    .single();

  if (error || !data) return jsonError(500, `프로필 저장 실패: ${error?.message ?? "unknown"}`);

  return jsonOk({ profile: data as Profile });
}
