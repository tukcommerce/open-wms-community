import { getAuthContext } from "@/lib/auth";
import { syncMissionsForUser } from "@/lib/growth";
import { jsonError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/me — 내 성장 프로필(역할·해금 단계·점수·아낀 시간) + 첫 3일 미션 진행 상태 */
export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");

  const synced = await syncMissionsForUser(ctx.user.id);
  return jsonOk({
    profile: synced.profile ?? ctx.profile,
    missions: synced.state,
    email: ctx.email,
  });
}
