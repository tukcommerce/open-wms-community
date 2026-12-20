import { getAuthContext } from "@/lib/auth";
import { isSchemaGapError } from "@/lib/hydrate";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import type { Profile } from "@/lib/types";
import { normalizeBody } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/profile — 닉네임·아바타 이모지·소개 설정
 * 프로필 사진(avatar_url)은 POST/DELETE /api/profile/avatar 가 관리하며, 여기서는 덮어쓰지 않고
 * 현재 사진 URL 을 함께 돌려줍니다. (SQL 실행 전에는 자동으로 기본 컬럼만 사용)
 */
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

  // upsert 에 avatar_url 을 넣지 않으므로 기존에 올린 프로필 사진은 그대로 유지됩니다.
  const payload = { id: ctx.user.id, nickname, avatar_emoji: avatarEmoji, bio };

  let saved: Partial<Profile> | null = null;
  const withAvatar = await ctx.supabase
    .from("comm_profiles")
    .upsert(payload, { onConflict: "id" })
    .select("id, nickname, avatar_emoji, bio, avatar_url")
    .single();

  if (withAvatar.error && isSchemaGapError(withAvatar.error)) {
    const retry = await ctx.supabase
      .from("comm_profiles")
      .upsert(payload, { onConflict: "id" })
      .select("id, nickname, avatar_emoji, bio")
      .single();
    if (retry.error || !retry.data) {
      return jsonError(500, `프로필 저장 실패: ${retry.error?.message ?? "unknown"}`);
    }
    saved = { ...(retry.data as Partial<Profile>), avatar_url: ctx.profile.avatar_url ?? null };
  } else if (withAvatar.error || !withAvatar.data) {
    return jsonError(500, `프로필 저장 실패: ${withAvatar.error?.message ?? "unknown"}`);
  } else {
    saved = withAvatar.data as Partial<Profile>;
  }

  const profile: Profile = {
    ...ctx.profile,
    nickname: saved.nickname ?? nickname,
    avatar_emoji: saved.avatar_emoji ?? avatarEmoji,
    bio: saved.bio ?? null,
    avatar_url: saved.avatar_url ?? null,
  };

  return jsonOk({ profile });
}
