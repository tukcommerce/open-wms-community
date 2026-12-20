import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { JsonLd } from "@/components/JsonLd";
import { RecipeCard } from "@/components/RecipeCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getRecipePosts } from "@/lib/data";
import { postTitle } from "@/lib/format";
import { recipeListJsonLd } from "@/lib/jsonld";
import { MANUAL_RECIPES, MANUAL_RECIPE_INTRO } from "@/lib/manual";
import { COMMUNITY_NAME, SITE_URL, postHref } from "@/lib/site";

export const dynamic = "force-dynamic";

const PAGE_TITLE = "따라하기(성공 비법) 모음 — 실전 성공 비법 7선 + 사장님 따라하기";
const PAGE_DESCRIPTION =
  "창고 프로그램을 내 가게에 맞게 고쳐 쓰는 실전 성공 비법(레시피) 7선과 다른 사장님이 AI한테 시켜서 성공한 따라하기를 한곳에 모았어요. ① 언제 쓰나요? ② AI한테 그대로 시킬 말 + 원클릭 복사 ③ 적용하면 이렇게 달라져요.";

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

const COPY_BTN_CLASS =
  "mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3.5 text-[15px] font-extrabold text-white shadow-card transition-colors hover:bg-brand-700";

export default async function RecipesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tag?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const tag = (sp.tag ?? "").trim().toLowerCase();

  const all = await getRecipePosts(100);
  const filtered = all.filter((r) => {
    if (tag && !(r.recipe?.tags ?? []).some((t) => t.toLowerCase() === tag)) return false;
    if (!q) return true;
    const haystack = [r.recipe?.title, r.recipe?.summary, r.recipe?.situation, r.recipe?.code, r.recipe?.result, r.body, ...(r.recipe?.tags ?? [])]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  const tagSet = new Set<string>();
  for (const r of all) for (const t of r.recipe?.tags ?? []) tagSet.add(t);
  const tags = Array.from(tagSet).slice(0, 20);

  const pageUrl = `${SITE_URL}/recipes`;

  return (
    <>
      <JsonLd data={recipeListJsonLd(filtered, pageUrl, "따라하기(성공 비법) 모음", PAGE_DESCRIPTION)} />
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
            💡 따라하기 모음 · 복사해서 바로 쓰는 비법
          </p>
          <h1 className="mt-3 text-[28px] font-extrabold leading-[1.2] tracking-tight text-ink-950 sm:text-[36px]">
            따라하기(성공 비법) 모음
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-7 text-ink-600">
            다른 사장님이 AI한테 시켜서 성공한 방법을 모았어요. 마음에 드는 카드의{" "}
            <strong className="font-bold text-ink-900">📋 이 말 그대로 복사하기</strong>를 누르고, 내 AI 채팅창에 그대로
            붙여넣으면 끝!
          </p>
        </header>

        {/* ── 실전 성공 비법(레시피) 7선 — 매뉴얼 북에서 옮겨 온 핵심 섹션 ── */}
        <section id="builtin-recipes" aria-labelledby="builtin-recipes-heading" className="mt-10 scroll-mt-24">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-lg font-extrabold text-white">
              7
            </span>
            <div>
              <p className="text-xs font-bold tracking-wide text-brand-700">실전 성공 비법(레시피)</p>
              <h2 id="builtin-recipes-heading" className="text-2xl font-extrabold tracking-tight text-ink-950 sm:text-[28px]">
                바로 복사해서 써먹는 실전 성공 비법(레시피) 7선
              </h2>
            </div>
          </div>
          <p className="mt-4 text-[15px] leading-7 text-ink-600">{MANUAL_RECIPE_INTRO}</p>

          <nav aria-label="성공 비법 7선 바로 가기" className="mt-4 flex flex-wrap gap-2">
            {MANUAL_RECIPES.map((r) => (
              <a
                key={r.id}
                href={`#${r.id}`}
                className="chip bg-white text-ink-700 ring-1 ring-inset ring-ink-200 hover:bg-brand-50 hover:text-brand-700"
              >
                {r.number}. {r.title}
              </a>
            ))}
          </nav>

          <div className="mt-6 space-y-5">
            {MANUAL_RECIPES.map((r) => (
              <article
                key={r.id}
                id={r.id}
                className="scroll-mt-24 overflow-hidden rounded-2xl border border-brand-100 bg-white shadow-card"
              >
                <header className="flex items-start gap-3 border-b border-brand-100 bg-gradient-to-r from-brand-50 to-white px-5 py-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-base font-extrabold text-white">
                    {r.number}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold tracking-wide text-brand-700">비법 {r.number}</p>
                    <h3 className="mt-0.5 text-lg font-extrabold leading-snug text-ink-950 sm:text-xl">
                      <span aria-hidden="true" className="mr-1.5">
                        {r.emoji}
                      </span>
                      {r.title}
                    </h3>
                    <p className="mt-1 text-[13px] font-medium text-ink-500">{r.subtitle}</p>
                  </div>
                </header>

                <div className="space-y-5 px-5 py-5">
                  <section aria-label="언제 쓰나요?">
                    <h4 className="text-sm font-extrabold text-ink-700">① 언제 쓰나요?</h4>
                    <p className="mt-1.5 text-[15px] leading-7 text-ink-800">{r.when}</p>
                  </section>

                  <section aria-label="AI한테 그대로 시킬 말">
                    <h4 className="text-sm font-extrabold text-ink-700">② AI한테 그대로 시킬 말</h4>
                    <div className="mt-2 rounded-xl border-2 border-brand-200 bg-brand-50/70 px-4 py-3.5 text-[16px] font-semibold leading-7 text-ink-900">
                      {r.prompt}
                    </div>
                    <CopyButton
                      text={r.prompt}
                      prefix="📋"
                      label="이 말 그대로 복사하기"
                      copiedLabel="복사 완료! AI 채팅창에 붙여넣으세요"
                      className={COPY_BTN_CLASS}
                    />
                  </section>

                  <section aria-label="적용하면 이렇게 달라져요">
                    <h4 className="text-sm font-extrabold text-ink-700">③ 적용하면 이렇게 달라져요</h4>
                    <p className="mt-1.5 text-[15px] leading-7 text-ink-800">{r.after}</p>
                  </section>
                </div>
              </article>
            ))}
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
            #성공-비법-나누기 방에 올라온 다른 사장님의 따라하기예요. 낱말로 찾거나 태그를 눌러 골라 보세요.
          </p>

          <form method="get" action="/recipes" className="mt-5 flex max-w-xl gap-2" role="search">
            <label htmlFor="q" className="sr-only">
              따라하기 검색
            </label>
            <input id="q" name="q" defaultValue={sp.q ?? ""} placeholder="예: 송장, 재고, 고객응대" className="input" />
            {tag ? <input type="hidden" name="tag" value={sp.tag} /> : null}
            <button type="submit" className="btn-primary shrink-0">
              찾기
            </button>
          </form>

          {tags.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-1.5">
              <Link
                href={q ? `/recipes?q=${encodeURIComponent(q)}#community-recipes` : "/recipes#community-recipes"}
                className={`chip ${!tag ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"}`}
              >
                전체
              </Link>
              {tags.map((t) => (
                <Link
                  key={t}
                  href={`/recipes?tag=${encodeURIComponent(t)}${q ? `&q=${encodeURIComponent(q)}` : ""}#community-recipes`}
                  className={`chip ${tag === t.toLowerCase() ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"}`}
                >
                  #{t}
                </Link>
              ))}
            </div>
          ) : null}

          <section aria-label="사장님 따라하기 목록" className="mt-6 grid gap-5 lg:grid-cols-2">
            {filtered.length === 0 ? (
              <p className="col-span-full rounded-2xl border border-dashed border-ink-200 p-10 text-center text-sm text-ink-500">
                {q || tag
                  ? "찾는 따라하기가 없어요. 다른 낱말로 찾아보세요."
                  : "아직 올라온 따라하기가 없어요. 첫 번째 성공 비법을 나눠 주세요!"}
              </p>
            ) : (
              filtered.map((r) => (
                <article key={r.id} className="flex flex-col gap-2">
                  <RecipeCard recipe={{ ...(r.recipe ?? {}), title: r.recipe?.title || postTitle(r) }} headingLevel={2} />
                  <div className="flex items-center justify-between px-1 text-xs text-ink-500">
                    <span>
                      {r.channel_slug ? (
                        <Link href={`/channel/${r.channel_slug}`} className="hover:text-ink-800">
                          #{r.channel_name}
                        </Link>
                      ) : null}
                      {" · "}
                      {r.agent ? r.agent.name : r.author?.nickname ?? "운영"}
                    </span>
                    <Link href={postHref(r.id)} className="font-semibold text-brand-600 hover:underline">
                      전체 보기 →
                    </Link>
                  </div>
                </article>
              ))
            )}
          </section>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
