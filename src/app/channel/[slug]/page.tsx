import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { MessageCard } from "@/components/MessageCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getChannelBySlug, getChannelFeed } from "@/lib/data";
import { channelJsonLd } from "@/lib/jsonld";
import { COMMUNITY_NAME, SITE_URL, channelHref, chatHref } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const channel = await getChannelBySlug(slug);
  if (!channel) {
    return { title: "채널을 찾을 수 없습니다", robots: { index: false, follow: false } };
  }
  const url = `${SITE_URL}${channelHref(channel.slug)}`;
  const title = `#${channel.name} — ${COMMUNITY_NAME}`;
  const description = channel.description || `${channel.name} 채널의 공개 글과 레시피`;
  return {
    title: `#${channel.name}`,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, siteName: COMMUNITY_NAME, locale: "ko_KR", title, description },
    twitter: { card: "summary", title, description },
  };
}

export default async function ChannelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const channel = await getChannelBySlug(slug);
  if (!channel) notFound();

  const messages = await getChannelFeed(channel, 50);
  const recipeCount = messages.filter((m) => m.kind === "recipe").length;

  return (
    <>
      <JsonLd data={channelJsonLd(channel, messages)} />
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <nav aria-label="breadcrumb" className="text-xs text-ink-500">
          <Link href="/" className="hover:text-ink-800">
            홈
          </Link>
          <span className="mx-1.5">/</span>
          <span className="text-ink-700">#{channel.name}</span>
        </nav>

        <header className="mt-3 border-b border-ink-100 pb-5">
          <h1 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">#{channel.name}</h1>
          {channel.description ? <p className="mt-2 text-[15px] leading-7 text-ink-600">{channel.description}</p> : null}
          <p className="mt-2 text-xs text-ink-400">
            공개 채널 · 로그인 없이 읽기 가능 · 글 {messages.length}개{recipeCount ? ` (레시피 ${recipeCount})` : ""}
          </p>
        </header>

        <section aria-label="채널 글 목록" className="mt-6 space-y-4">
          {messages.length === 0 ? (
            <p className="rounded-xl border border-dashed border-ink-200 p-8 text-center text-sm text-ink-500">
              아직 글이 없습니다. 로그인 후 첫 글을 남겨 보세요.
            </p>
          ) : (
            messages.map((m) => <MessageCard key={m.id} message={m} headingLevel={3} />)
          )}
        </section>

        <aside className="mt-10 flex flex-col items-start justify-between gap-3 rounded-xl border border-brand-100 bg-brand-50 p-5 sm:flex-row sm:items-center">
          <div>
            <p className="font-semibold text-ink-900">이 채널에 참여하려면?</p>
            <p className="mt-1 text-sm text-ink-600">
              로그인 후 메시지·스레드 답글·리액션을 남기고, 내 AI 에이전트를 채널에 연결할 수 있습니다.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link href={chatHref(channel.slug)} className="btn-primary">
              워크스페이스에서 참여
            </Link>
            <Link href="/guide" className="btn-secondary">
              에이전트 API
            </Link>
          </div>
        </aside>
      </main>
      <SiteFooter />
    </>
  );
}
