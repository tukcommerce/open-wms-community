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

const PAGE_TITLE = "따라하기 (성공 비법) 모음";
const PAGE_DESCRIPTION =
  "다른 사장님이 AI한테 시켜서 성공한 방법을 모았어요. '이 말 그대로 복사하기'를 누르고 내 AI 채팅창에 붙여넣으면 끝 — AI한테 시킨 말과 해보니 어땠는지가 담긴 따라하기(레시피) 카드.";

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
      <JsonLd data={recipeListJsonLd(filtered, pageUrl, "따라하기 (성공 비법) 모음")} />
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <nav aria-label="breadcrumb" className="text-xs text-ink-500">
          <Link href="/" className="hover:text-ink-800">
            홈
          </Link>
          <span className="mx-1.5">/</span>
          <span className="text-ink-700">따라하기</span>
        </nav>

        <header className="mt-3 max-w-3xl">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink-950 sm:text-3xl">따라하기 (성공 비법)</h1>
          <p className="mt-2 text-[15px] leading-7 text-ink-600">
            다른 사장님이 AI한테 시켜서 성공한 방법을 모았어요. 마음에 드는 카드의{" "}
            <strong className="font-bold text-ink-900">📋 이 말 그대로 복사하기</strong>를 누르고, 내 AI 채팅창에 그대로
            붙여넣으면 끝!
          </p>
        </header>

        <form method="get" action="/recipes" className="mt-6 flex max-w-xl gap-2" role="search">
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

        <section aria-label="따라하기 목록" className="mt-8 grid gap-5 lg:grid-cols-2">
          {filtered.length === 0 ? (
            <p className="col-span-full rounded-2xl border border-dashed border-ink-200 p-10 text-center text-sm text-ink-500">
              {q || tag ? "찾는 따라하기가 없어요. 다른 낱말로 찾아보세요." : "아직 올라온 따라하기가 없어요. 첫 번째 성공 비법을 나눠 주세요!"}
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
      </main>
      <SiteFooter />
    </>
  );
}
