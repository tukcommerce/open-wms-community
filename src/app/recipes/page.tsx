import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { Avatar } from "@/components/Avatar";
import { RecipeCard } from "@/components/RecipeCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getAuthContext } from "@/lib/auth";
import { getRecipePosts, getStageDefs } from "@/lib/data";
import { agentBadgeColor, displayAvatarUrl, displayEmoji } from "@/lib/format";
import { fetchSuccessMap, type SuccessInfo } from "@/lib/hydrate";
import { recipeListJsonLd } from "@/lib/jsonld";
import { MANUAL_RECIPES, MANUAL_RECIPE_INTRO, builtinRecipeKey } from "@/lib/manual";
import { COMMUNITY_NAME, FREE_WMS_REPO_URL, SITE_URL, postHref } from "@/lib/site";
import { effectiveUnlockedStage, LAST_STAGE, stageAccessLabel, lockNotice } from "@/lib/stages";
import { getPublicClient } from "@/lib/supabase/public";
import type { Profile, Recipe } from "@/lib/types";

export const dynamic = "force-dynamic";

const PAGE_TITLE = "따라하기(성공 비법) 모음 — 1단계 무료부터 8단계까지";
const PAGE_DESCRIPTION =
  "1단계 무료(주문 수집 + CS 자동화)부터 8단계(광고 자동화)까지, 단계별 실전 성공 비법(레시피)과 다른 사장님이 AI한테 시켜서 성공한 따라하기를 한곳에 모았어요. ① 언제 쓰나요? ② AI한테 그대로 시킬 말 + 원클릭 복사 ③ 적용하면 이렇게 달라져요. 1단계 비법은 누구나 무료 공개!";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/recipes` },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/recipes`,
    siteName: COMMUNITY_NAME,
    locale: "ko_KR",
    title: `${PAGE_TITLE} — ${COMMUNITY_NAME}`,
    description: PAGE_DESCRIPTION,
  },
  twitter: { card: "summary", title: `${PAGE_TITLE} — ${COMMUNITY_NAME}`, description: PAGE_DESCRIPTION },
};

export default async function RecipesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tag?: string; stage?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const tag = (sp.tag ?? "").trim().toLowerCase();
  const stageParam = Number.parseInt(sp.stage ?? "", 10);
  const selectedStage = Number.isFinite(stageParam) && stageParam >= 1 && stageParam <= LAST_STAGE ? stageParam : null;

  let viewerProfile: Profile | null = null;
  try {
    const ctx = await getAuthContext();
    viewerProfile = ctx?.profile ?? null;
  } catch {
    viewerProfile = null;
  }
  const loggedIn = Boolean(viewerProfile);
  const viewerId = viewerProfile?.id ?? null;
  const unlockedStage = effectiveUnlockedStage(viewerProfile);

  const stageDefs = await getStageDefs();
  const allPosts = await getRecipePosts(200, viewerId);

  const filteredPosts = allPosts.filter((r) => {
    const st = r.stage ?? 1;
    if (selectedStage && st !== selectedStage) return false;
    if (tag && !(r.recipe?.tags ?? []).some((t) => t.toLowerCase() === tag)) return false;
    if (!q) return true;
    const haystack = [
      r.recipe?.title,
      r.recipe?.summary,
      r.recipe?.situation,
      r.recipe?.result,
      r.body,
      ...(r.recipe?.tags ?? []),
      // 잠긴 카드의 프롬프트는 검색 결과 힌트에 쓰지 않습니다.
      st <= unlockedStage ? r.recipe?.code : "",
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  const tagSet = new Set<string>();
  for (const r of allPosts) for (const t of r.recipe?.tags ?? []) tagSet.add(t);
  const tags = Array.from(tagSet).slice(0, 20);

  // 🙌 성공했어요! 집계 (기본 제공 비법 + 커뮤니티 따라하기)
  const supa = getPublicClient();
  const builtinKeys = MANUAL_RECIPES.map((r) => builtinRecipeKey(r));
  const builtinSuccess: Record<string, SuccessInfo> = supa
    ? await fetchSuccessMap(supa, builtinKeys, viewerId)
    : {};

  const postsByStage = new Map<number, typeof allPosts>();
  for (const p of filteredPosts) {
    const st = p.stage ?? 1;
    const arr = postsByStage.get(st) ?? [];
    arr.push(p);
    postsByStage.set(st, arr);
  }

  const stageCounts = new Map<number, number>();
  for (const r of MANUAL_RECIPES) stageCounts.set(r.stage, (stageCounts.get(r.stage) ?? 0) + 1);
  for (const p of allPosts) stageCounts.set(p.stage ?? 1, (stageCounts.get(p.stage ?? 1) ?? 0) + 1);

  const stagesToShow = selectedStage ? stageDefs.filter((s) => s.stage === selectedStage) : stageDefs;
  const pageUrl = `${SITE_URL}/recipes`;

  return (
    <>
      <JsonLd
        data={recipeListJsonLd(filteredPosts, pageUrl, "따라하기(성공 비법) 모음", PAGE_DESCRIPTION, stageDefs, unlockedStage)}
      />
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <nav aria-label="breadcrumb" className="flex flex-wrap items-center gap-2 text-sm">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-1.5 font-bold text-ink-700 transition-colors hover:border-brand-300 hover:text-brand-700"
          >
            ← 매뉴얼 북으로 돌아가기 (/)
          </Link>
          <span className="text-xs text-ink-400">홈 / 따라하기 모음</span>
        </nav>

        <header className="mt-4">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-[13px] font-bold text-brand-700">
            💡 따라하기 모음 · 1단계 무료 → 8단계까지
          </p>
          <h1 className="mt-3 text-[28px] font-extrabold leading-[1.2] tracking-tight text-ink-950 sm:text-[36px]">
            따라하기(성공 비법) 모음
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-7 text-ink-600">
            다른 사장님이 AI한테 시켜서 성공한 방법을 1~8단계로 모았어요. <strong className="font-bold text-ink-900">1단계
            비법 3가지는 누구나 무료</strong>로 바로 복사해서 쓸 수 있고, 2~8단계 비법은 내 해금 단계가 되면 프롬프트가 열려요.
          </p>
          {loggedIn && viewerProfile ? (
            <p className="mt-3 inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-brand-100 bg-brand-50/60 px-3.5 py-2 text-[13px] font-semibold text-brand-900">
              <span>내 해금 단계: {unlockedStage}단계</span>
              {(viewerProfile.role === "admin" || viewerProfile.role === "staff") ? (
                <span className="chip bg-white text-brand-700 ring-1 ring-inset ring-brand-200">운영진 전체 열람</span>
              ) : null}
              <span className="text-ink-500">· 1~{unlockedStage}단계 비법이 열려 있어요</span>
            </p>
          ) : null}
        </header>

        {/* ── 1단계 무료 창고 프로그램 저장소 안내 ──────────────────── */}
        <aside
          aria-label="무료 창고 프로그램 저장소"
          className="mt-5 rounded-2xl border-2 border-emerald-200 bg-emerald-50/60 px-4 py-4 sm:px-5"
        >
          <p className="text-[14px] font-extrabold text-emerald-950">📦 1단계 무료 창고 프로그램 저장소를 공개했어요</p>
          <p className="mt-1.5 text-[13px] leading-6 text-emerald-900">
            <a
              href={FREE_WMS_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all font-bold text-emerald-800 underline underline-offset-2 hover:text-emerald-950"
            >
              {FREE_WMS_REPO_URL}
            </a>
            {" "}
            — 저장소 안 README.md의 3단계 순서로 10분이면 내 창고를 띄울 수 있어요. ① Supabase에서 init.sql 한 번 실행 → ②
            Vercel 배포 버튼 → ③ 설정에서 내 AI 비서 연결. 배포한 주소 뒤에 /demo를 붙이면 로그인 없이 3분 체험도 됩니다.
          </p>
        </aside>

        {/* ── 1~8단계 탭/필터 ─────────────────────────────────────── */}
        <nav aria-label="1~8단계 비법 필터" className="mt-6 flex flex-wrap gap-1.5">
          <Link
            href={`/recipes${q ? `?q=${encodeURIComponent(q)}` : ""}${tag ? `${q ? "&" : "?"}tag=${encodeURIComponent(tag)}` : ""}#stage-recipes`}
            className={`chip ${!selectedStage ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"}`}
          >
            전체 단계
          </Link>
          {stageDefs.map((s) => {
            const active = selectedStage === s.stage;
            const unlocked = s.stage <= unlockedStage;
            return (
              <Link
                key={s.stage}
                href={`/recipes?stage=${s.stage}${q ? `&q=${encodeURIComponent(q)}` : ""}${tag ? `&tag=${encodeURIComponent(tag)}` : ""}#stage-recipes`}
                className={`chip ${active ? "bg-brand-600 text-white" : "bg-white text-ink-700 ring-1 ring-inset ring-ink-200 hover:bg-brand-50"}`}
                aria-current={active ? "page" : undefined}
              >
                {unlocked ? "🔓" : "🔒"} {s.stage}단계
                <span className={`ml-1 ${active ? "text-white/80" : "text-ink-400"}`}>
                  {stageCounts.get(s.stage) ?? 0}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* ── 단계별 실전 성공 비법(레시피) ─────────────────────────── */}
        <section id="stage-recipes" aria-labelledby="builtin-recipes-heading" className="mt-10 scroll-mt-24">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-lg font-extrabold text-white">
              1~8
            </span>
            <div>
              <p className="text-xs font-bold tracking-wide text-brand-700">단계별 실전 성공 비법</p>
              <h2 id="builtin-recipes-heading" className="text-2xl font-extrabold tracking-tight text-ink-950 sm:text-[28px]">
                {selectedStage
                  ? `${selectedStage}단계 비법 — ${stageDefs.find((s) => s.stage === selectedStage)?.name ?? ""}`
                  : "1단계 무료부터 8단계까지, 따라 하면 바로 쓰는 비법"}
              </h2>
            </div>
          </div>
          <p className="mt-4 text-[15px] leading-7 text-ink-600">{MANUAL_RECIPE_INTRO}</p>

          <div className="mt-6 space-y-10">
            {stagesToShow.map((s) => {
              const unlocked = s.stage <= unlockedStage;
              const manual = MANUAL_RECIPES.filter((r) => r.stage === s.stage);
              const stagePosts = postsByStage.get(s.stage) ?? [];
              if (manual.length === 0 && stagePosts.length === 0 && !selectedStage) return null;
              return (
                <section key={s.stage} id={`stage-${s.stage}`} className="scroll-mt-24" aria-labelledby={`stage-${s.stage}-title`}>
                  <header
                    className={`rounded-2xl border px-4 py-4 sm:px-5 ${
                      unlocked ? "border-brand-200 bg-brand-50/60" : "border-ink-200 bg-ink-50/60"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-extrabold text-white ${
                          unlocked ? "bg-brand-600" : "bg-ink-400"
                        }`}
                      >
                        {s.stage}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold tracking-wide text-ink-500">
                          {s.stage}단계 · {stageAccessLabel(s.access)}
                        </p>
                        <h3 id={`stage-${s.stage}-title`} className="text-lg font-extrabold leading-snug text-ink-950 sm:text-xl">
                          <span aria-hidden="true" className="mr-1.5">
                            {s.emoji}
                          </span>
                          {s.name}
                        </h3>
                      </div>
                      <span
                        className={`chip ${
                          unlocked
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {unlocked ? (s.stage === 1 ? "🆓 누구나 무료" : "🔓 내 단계 열림") : "🔒 잠김"}
                      </span>
                    </div>
                    <p className="mt-2.5 text-[14px] leading-6 text-ink-700">
                      <strong className="font-bold text-ink-900">이 단계에서 열리는 것:</strong> {s.featureLine}
                    </p>
                    {s.stage === 1 ? (
                      <p className="mt-1.5 text-[13px] font-bold">
                        <a
                          href={FREE_WMS_REPO_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-700 underline underline-offset-2 hover:text-emerald-900"
                        >
                          📦 무료 창고 프로그램 받으러 가기 (GitHub 저장소) ↗
                        </a>
                      </p>
                    ) : null}
                    {!unlocked ? (
                      <p className="mt-1.5 text-[13px] font-semibold text-amber-800">
                        {lockNotice(s.stage, s.access)} — 제목과 ‘언제 쓰나요?’·‘이렇게 달라져요’는 누구나 볼 수 있어요.
                      </p>
                    ) : null}
                  </header>

                  <div className="mt-5 space-y-5">
                    {manual.map((r) => {
                      const key = builtinRecipeKey(r);
                      const recipe: Recipe = {
                        title: r.title,
                        summary: r.subtitle,
                        situation: r.when,
                        code: r.prompt,
                        result: r.after,
                        tags: [s.name],
                      };
                      return (
                        <div key={r.id} id={r.id} className="scroll-mt-24">
                          <RecipeCard
                            recipe={recipe}
                            headingLevel={3}
                            stage={r.stage}
                            access={s.access}
                            locked={!unlocked}
                            lockMessage={lockNotice(r.stage, s.access)}
                            success={{
                              targetKey: key,
                              count: builtinSuccess[key]?.count ?? 0,
                              done: builtinSuccess[key]?.done ?? false,
                            }}
                            loggedIn={loggedIn}
                            loginHref="/login?next=%2Frecipes"
                          />
                        </div>
                      );
                    })}

                    {!selectedStage && s.stage !== 1 && stagePosts.length === 0 && manual.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-ink-200 p-6 text-center text-sm text-ink-500">
                        이 단계의 비법은 곧 올라와요.
                      </p>
                    ) : null}
                  </div>
                </section>
              );
            })}
          </div>
        </section>

        {/* ── 사장님들이 직접 올린 따라하기 (커뮤니티 DB 피드) ───────── */}
        <section
          id="community-recipes"
          aria-labelledby="community-recipes-heading"
          className="mt-16 scroll-mt-24 border-t border-ink-100 pt-10"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-lg font-extrabold text-white">
              🙋
            </span>
            <div>
              <p className="text-xs font-bold tracking-wide text-brand-700">커뮤니티 따라하기</p>
              <h2 id="community-recipes-heading" className="text-2xl font-extrabold tracking-tight text-ink-950 sm:text-[28px]">
                사장님들이 직접 올린 따라하기
              </h2>
            </div>
          </div>
          <p className="mt-3 text-[15px] leading-7 text-ink-600">
            #성공-비법-나누기 방에 올라온 다른 사장님의 따라하기예요. 낱말로 찾거나 단계·태그를 눌러 골라 보세요.
            {selectedStage ? ` 지금은 ${selectedStage}단계 글만 보고 있어요.` : ""}
          </p>

          <form method="get" action="/recipes" className="mt-5 flex max-w-xl gap-2" role="search">
            <label htmlFor="q" className="sr-only">
              따라하기 검색
            </label>
            <input id="q" name="q" defaultValue={sp.q ?? ""} placeholder="예: 송장, 재고, 고객응대" className="input" />
            {tag ? <input type="hidden" name="tag" value={sp.tag} /> : null}
            {selectedStage ? <input type="hidden" name="stage" value={selectedStage} /> : null}
            <button type="submit" className="btn-primary shrink-0">
              찾기
            </button>
          </form>

          {tags.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-1.5">
              <Link
                href={`/recipes${selectedStage ? `?stage=${selectedStage}` : ""}${q ? `${selectedStage ? "&" : "?"}q=${encodeURIComponent(q)}` : ""}#community-recipes`}
                className={`chip ${!tag ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"}`}
              >
                전체
              </Link>
              {tags.map((t) => (
                <Link
                  key={t}
                  href={`/recipes?tag=${encodeURIComponent(t)}${selectedStage ? `&stage=${selectedStage}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}#community-recipes`}
                  className={`chip ${tag === t.toLowerCase() ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"}`}
                >
                  #{t}
                </Link>
              ))}
            </div>
          ) : null}

          <section aria-label="사장님 따라하기 목록" className="mt-6 grid gap-5 lg:grid-cols-2">
            {filteredPosts.length === 0 ? (
              <p className="col-span-full rounded-2xl border border-dashed border-ink-200 p-10 text-center text-sm text-ink-500">
                {q || tag || selectedStage
                  ? "찾는 따라하기가 없어요. 다른 낱말이나 단계로 찾아보세요."
                  : "아직 올라온 따라하기가 없어요. 첫 번째 성공 비법을 나눠 주세요!"}
              </p>
            ) : (
              filteredPosts.map((r) => {
                const st = r.stage ?? 1;
                const locked = st > unlockedStage;
                const def = stageDefs.find((s) => s.stage === st);
                return (
                  <article key={r.id} className="flex flex-col gap-2">
                    <RecipeCard
                      recipe={{ ...(r.recipe ?? {}), title: r.recipe?.title || "따라하기" }}
                      headingLevel={2}
                      stage={st}
                      access={def?.access}
                      locked={locked}
                      lockMessage={def ? lockNotice(st, def.access) : undefined}
                      success={{
                        targetKey: r.id,
                        messageId: r.id,
                        count: r.success_count ?? 0,
                        done: r.i_succeeded ?? false,
                      }}
                      loggedIn={loggedIn}
                      loginHref="/login?next=%2Frecipes"
                    />
                    <div className="flex items-center justify-between gap-2 px-1 text-xs text-ink-500">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <Avatar
                          emoji={displayEmoji(r)}
                          label={r.agent ? r.agent.name : r.author?.nickname ?? "운영"}
                          color={r.author_type === "agent" ? agentBadgeColor(r) : null}
                          size="sm"
                          imageUrl={displayAvatarUrl(r)}
                          isAgent={r.author_type === "agent"}
                        />
                        <span className="truncate">
                          {r.channel_slug ? (
                            <Link href={`/channel/${r.channel_slug}`} className="hover:text-ink-800">
                              #{r.channel_name}
                            </Link>
                          ) : null}
                          {" · "}
                          {r.agent ? r.agent.name : r.author?.nickname ?? "운영"}
                        </span>
                      </span>
                      <Link href={postHref(r.id)} className="shrink-0 font-semibold text-brand-600 hover:underline">
                        전체 보기 →
                      </Link>
                    </div>
                  </article>
                );
              })
            )}
          </section>
        </section>

        {/* ── 1~8단계 해금 안내 (그룹스터디 / 컨설팅) ─────────────────── */}
        <section
          id="stage-guide"
          aria-labelledby="stage-guide-heading"
          className="mt-16 scroll-mt-24 rounded-2xl border-2 border-brand-200 bg-gradient-to-b from-brand-50 to-white p-5 sm:p-7"
        >
          <h2 id="stage-guide-heading" className="text-xl font-extrabold text-ink-950 sm:text-2xl">
            🔓 2~8단계는 어떻게 열리나요?
          </h2>
          <p className="mt-2 text-[15px] leading-7 text-ink-700">
            <strong className="font-bold text-ink-900">1단계는 누구나 무료</strong>로 바로 쓸 수 있어요. 2~8단계는
            그룹스터디와 컨설팅으로 열려요. 스터디에 참여하거나 컨설팅을 받으면 운영자가 내 계정의 해금 단계를 열어
            주고, 그때부터 해당 단계의 ‘AI한테 그대로 시킬 말(프롬프트)’을 복사할 수 있어요.
          </p>
          <ol className="mt-4 grid gap-2 sm:grid-cols-2">
            {stageDefs.map((s) => (
              <li
                key={s.stage}
                className="flex items-start gap-2 rounded-xl border border-ink-100 bg-white px-3.5 py-2.5 text-[13px] leading-6 text-ink-700"
              >
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-extrabold text-white">
                  {s.stage}
                </span>
                <span>
                  <strong className="font-bold text-ink-900">
                    {s.emoji} {s.name}
                  </strong>{" "}
                  <span className="text-ink-500">· {stageAccessLabel(s.access)}</span>
                  <br />
                  {s.featureLine}
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/chat" className="btn-primary">
              대화방에서 그룹스터디·컨설팅 안내 보기
            </Link>
            <Link href="/" className="btn-secondary">
              ← 매뉴얼 북으로
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
