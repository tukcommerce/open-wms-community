import { getAuthContext } from "@/lib/auth";
import { CHANNEL_COLUMNS } from "@/lib/hydrate";
import { easyChannel } from "@/lib/easy";
import { jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { cleanChannelName, slugifyChannel } from "@/lib/site";
import type { Channel } from "@/lib/types";
import { CHANNEL_SLUG_RE, LIMITS, normalizeBody } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/channels — 공개 채널 목록 */
export async function GET() {
  const ctx = await getAuthContext();
  const supabase = ctx?.supabase ?? (await import("@/lib/supabase/public")).getPublicClient();
  if (!supabase) return jsonError(503, "Supabase 가 설정되지 않았습니다.");

  const { data, error } = await supabase
    .from("comm_channels")
    .select(CHANNEL_COLUMNS)
    .eq("is_public", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) return jsonError(500, `채널 조회 실패: ${error.message}`);
  return jsonOk({ channels: ((data ?? []) as Channel[]).map(easyChannel) });
}

/** POST /api/channels — 로그인한 회원이 새 채널 생성 */
export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return jsonError(401, "로그인이 필요합니다.");

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const name = cleanChannelName(typeof body.name === "string" ? body.name : "");
  if (!name) return jsonError(400, "채널 이름을 입력하세요.");

  let slug = typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
  const autoSlug = !slug;
  if (slug && !CHANNEL_SLUG_RE.test(slug)) {
    return jsonError(400, "slug 는 영문 소문자·숫자·하이픈 2~49자여야 합니다.");
  }

  const description = normalizeBody(body.description, LIMITS.description) || null;
  const isPublic = body.is_public !== false;

  // slug 충돌 처리: 직접 지정했으면 409, 자동 생성이면 접미사
  for (let attempt = 0; attempt < 4; attempt++) {
    if (!slug) slug = slugifyChannel(name);
    if (!autoSlug && attempt > 0) break;

    const { data: existing } = await ctx.supabase
      .from("comm_channels")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();

    if (existing) {
      if (!autoSlug) return jsonError(409, `이미 사용 중인 slug 입니다: ${slug}`);
      slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
      continue;
    }

    const { data, error } = await ctx.supabase
      .from("comm_channels")
      .insert({
        slug,
        name,
        description,
        is_public: isPublic,
        is_default: false,
        created_by: ctx.user.id,
        sort_order: 100,
      })
      .select(CHANNEL_COLUMNS)
      .single();

    if (error) {
      if (error.code === "23505") {
        if (!autoSlug) return jsonError(409, `이미 사용 중인 slug 입니다: ${slug}`);
        slug = "";
        continue;
      }
      return jsonError(500, `채널 생성 실패: ${error.message}`);
    }
    return jsonOk({ channel: data as Channel }, 201);
  }

  return jsonError(409, "채널 slug 를 만들지 못했습니다. 다른 이름으로 다시 시도해 주세요.");
}
