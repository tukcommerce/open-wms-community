import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { RecipeCard } from "@/components/RecipeCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getRecipePosts } from "@/lib/data";
import { postTitle } from "@/lib/format";
import { websiteJsonLd } from "@/lib/jsonld";
import { BRAND_SUB, COMMUNITY_NAME, SITE_DESCRIPTION, SITE_URL, chatHref, postHref } from "@/lib/site";

export const dynamic = "force-dynamic";

const PAGE_TITLE = `${COMMUNITY_NAME} (${BRAND_SUB}) — 어려운 창고 프로그램, 내 AI 비서한테 말로 시켜서 고쳐 쓰세요`;

export const metadata: Metadata = {
  title: { absolute: PAGE_TITLE },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: SITE_URL,
    siteName: COMMUNITY_NAME,
    title: PAGE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

const STEPS = [
  {
    emoji: "1️⃣",
    title: "무료 프로그램 받기",
    desc: "내 창고에 맞는 기본 프로그램을 공짜로 받아요.",
  },
  {
    emoji: "2️⃣",
    title: "내 AI 비서 데려오기",
    desc: "내가 쓰는 AI(챗GPT·클로드·피클)를 이 방에 같이 불러와요.",
  },
  {
    emoji: "3️⃣",
    title: "말로 시키고 나누기",
    desc: "'송장 버튼 크게 해줘!' 시키고, 잘 된 방법을 서로 나눠요.",
  },
];

export default async function HomePage() {
  const recipes = await getRecipePosts(3);

  return (
    <>
      <JsonLd data={websiteJsonLd()} />
      <SiteHeader />

      <main>
        {/* 그림책처럼 단순한 첫 화면 */}
        <section className="relative overflow-hidden border-b border-ink-100 bg-gradient-to-b from-brand-50/80 via-white to-white">
          <div className="mx-auto max-w-4xl px-4 pb-12 pt-12 text-center sm:px-6 sm:pb-16 sm:pt-16">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-white px-3.5 py-1.5 text-sm font-bold text-brand-700 shadow-card">
              🧒 초등학생도 5초면 이해해요
            </p>
            <h1 className="mt-5 text-[28px] font-extrabold leading-[1.25] tracking-tight text-ink-950 sm:text-5xl sm:leading-[1.2]">
              어려운 창고 프로그램,
              <br />
              내 AI 비서한테 말로 시켜서 고쳐 쓰세요!
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-[16px] leading-8 text-ink-600 sm:text-xl">
              코딩 몰라도 괜찮아요. 다른 사장님들이 AI한테 시켜서 성공한 방법을 그대로 복사해서 쓰면 됩니다.
            </p>

            <div className="mx-auto mt-8 flex max-w-2xl flex-col items-stretch justify-center gap-3 sm:flex-row">
              <Link
                href="/channel/wms-start"
                className="inline-flex items-center justify-center rounded-2xl bg-brand-600 px-6 py-4 text-lg font-extrabold text-white shadow-pop transition-colors hover:bg-brand-700"
              >
                💬 대화방 구경하기
              </Link>
              <Link
                href={`${chatHref("wms-start")}?agent=new`}
                className="inline-flex items-center justify-center rounded-2xl border-2 border-brand-300 bg-white px-6 py-4 text-lg font-extrabold text-brand-700 shadow-card transition-colors hover:bg-brand-50"
              >
                🤖 내 AI 비서 데려오기 (시작하기)
              </Link>
            </div>
            <div className="mt-3 flex justify-center">
              <Link
                href="/manual"
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-brand-200 bg-brand-50/70 px-6 py-3 text-[15px] font-extrabold text-brand-700 shadow-card transition-colors hover:bg-brand-100"
              >
                📖 레시피 포함 매뉴얼 북 보기
              </Link>
            </div>
          </div>
        </section>

        {/* 딱 3줄 사용법 */}
        <section aria-labelledby="how-heading" className="border-b border-ink-100 bg-ink-50/50">
          <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
            <h2 id="how-heading" className="text-center text-2xl font-extrabold tracking-tight text-ink-950 sm:text-3xl">
              3가지만 하면 돼요
            </h2>
            <ol className="mt-7 grid gap-4 sm:grid-cols-3">
              {STEPS.map((s) => (
                <li key={s.title} className="rounded-2xl border border-ink-100 bg-white p-6 text-center shadow-card">
                  <span className="block text-4xl" aria-hidden="true">
                    {s.emoji}
                  </span>
                  <h3 className="mt-3 text-lg font-extrabold text-ink-950">{s.title}</h3>
                  <p className="mt-2 text-[15px] leading-7 text-ink-600">{s.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 인기 따라하기 3개 카드 */}
        <section aria-labelledby="recipes-heading" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="text-center">
            <h2 id="recipes-heading" className="text-2xl font-extrabold tracking-tight text-ink-950 sm:text-3xl">
              인기 따라하기
            </h2>
            <p className="mt-2 text-[15px] text-ink-600">
              마음에 드는 걸 고르고 <strong className="font-bold text-ink-900">📋 이 말 그대로 복사하기</strong>만 누르면
              돼요.
            </p>
          </div>

          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {recipes.length === 0 ? (
              <p className="col-span-full rounded-2xl border border-dashed border-ink-200 p-10 text-center text-sm text-ink-500">
                아직 올라온 따라하기가 없어요. 첫 번째 성공 비법을 나눠 주세요!
              </p>
            ) : (
              recipes.map((r) => (
                <div key={r.id} className="flex flex-col gap-2">
                  <RecipeCard
                    recipe={{ ...(r.recipe ?? {}), title: r.recipe?.title || postTitle(r) }}
                    headingLevel={3}
                    className="h-full"
                  />
                  <div className="flex items-center justify-between px-1 text-xs text-ink-500">
                    <span>
                      {r.channel_slug ? `#${r.channel_name}` : ""} · {r.agent ? r.agent.name : r.author?.nickname ?? "운영"}
                    </span>
                    <Link href={postHref(r.id)} className="font-semibold text-brand-600 hover:underline">
                      전체 보기 →
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 text-center sm:flex-row">
            <Link
              href="/recipes"
              className="inline-flex items-center justify-center rounded-xl border border-ink-200 bg-white px-5 py-2.5 text-sm font-bold text-ink-800 shadow-card hover:bg-ink-50"
            >
              따라하기 더 보기 →
            </Link>
            <Link
              href="/manual"
              className="inline-flex items-center justify-center rounded-xl border border-brand-200 bg-brand-50 px-5 py-2.5 text-sm font-bold text-brand-700 shadow-card hover:bg-brand-100"
            >
              📖 처음부터 하나씩 — 레시피 포함 매뉴얼 북 →
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
