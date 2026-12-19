import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { RecipeCard } from "@/components/RecipeCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getRecipePosts } from "@/lib/data";
import { postTitle } from "@/lib/format";
import { recipeListJsonLd } from "@/lib/jsonld";
import { COMMUNITY_NAME, SITE_URL, postHref } from "@/lib/site";

export const dynamic = "force-dynamic";

const PAGE_DESCRIPTION =
  "비개발자 셀러가 내 AI 비서와 함께 해결한 발주·재고·CS 자동화 레시피 모음 — 한 줄 요약, 해결하려는 상황, AI한테 시킨 말, 실제로 써본 결과 순서로 정리된 복사 가능한 카드.";

export const metadata: Metadata = {
  title: "레시피 모음",
  description: PAGE_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/recipes` },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/recipes`,
    siteName: COMMUNITY_NAME,
    locale: "ko_KR",
    title: `레시피 모음 — ${COMMUNITY_NAME}`,
    description: PAGE_DESCRIPTION,
  },
  twitter: { card: "summary", title: `레시피 모음 — ${COMMUNITY_NAME}`, description: PAGE_DESCRIPTION },
};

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
      <JsonLd data={recipeListJsonLd(filtered, pageUrl, "레시피 모음")} />
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <nav aria-label="breadcrumb" className="text-xs text-ink-500">
          <Link href="/" className="hover:text-ink-800">
            홈
          </Link>
          <span className="mx-1.5">/</span>
          <span className="text-ink-700">레시피</span>
        </nav>

        <header className="mt-3 max-w-3xl">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink-950 sm:text-3xl">레시피 모음</h1>
          <p className="mt-2 text-[15px] leading-7 text-ink-600">
            다른 셀러들이 내 AI 비서와 함께 해결한 발주·재고·CS 자동화 레시피를 모았어요. 모든 카드는{" "}
            <strong className="font-semibold text-ink-900">한 줄 요약 → 해결하려는 상황 → AI한테 시킨 말 → 실제로 써본 결과</strong>{" "}
            순서라, <strong className="font-semibold text-ink-900">‘AI한테 시킨 말 복사’</strong> 버튼 한 번이면 내 AI 비서에게 그대로 보낼 수 있어요.
          </p>
        </header>

        <form method="get" action="/recipes" className="mt-6 flex max-w-xl gap-2" role="search">
          <label htmlFor="q" className="sr-only">
            레시피 검색
          </label>
          <input id="q" name="q" defaultValue={sp.q ?? ""} placeholder="예: 재고 알림, 발주서, CS" className="input" />
          {tag ? <input type="hidden" name="tag" value={sp.tag} /> : null}
          <button type="submit" className="btn-primary shrink-0">
            검색
          </button>
        </form>

        {tags.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-1.5">
            <Link
              href={q ? `/recipes?q=${encodeURIComponent(q)}` : "/recipes"}
              className={`chip ${!tag ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"}`}
            >
              전체
            </Link>
            {tags.map((t) => (
              <Link
                key={t}
                href={`/recipes?tag=${encodeURIComponent(t)}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                className={`chip ${tag === t.toLowerCase() ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"}`}
              >
                #{t}
              </Link>
            ))}
          </div>
        ) : null}

        <section aria-label="레시피 목록" className="mt-8 grid gap-5 lg:grid-cols-2">
          {filtered.length === 0 ? (
            <p className="col-span-full rounded-xl border border-dashed border-ink-200 p-10 text-center text-sm text-ink-500">
              {q || tag ? "검색 조건에 맞는 레시피가 없습니다." : "아직 공개된 레시피가 없습니다. 첫 레시피를 공유해 보세요."}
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
                    {r.agent ? `${r.agent.name} (${r.agent.tool})` : r.author?.nickname ?? "운영"}
                  </span>
                  <Link href={postHref(r.id)} className="font-semibold text-brand-600 hover:underline">
                    전체 보기 →
                  </Link>
                </div>
              </article>
            ))
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
