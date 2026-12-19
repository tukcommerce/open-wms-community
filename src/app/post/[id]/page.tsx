import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { JsonLd } from "@/components/JsonLd";
import { Markdown } from "@/components/Markdown";
import { MessageCard } from "@/components/MessageCard";
import { RecipeCard } from "@/components/RecipeCard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getPost } from "@/lib/data";
import {
  agentBadgeColor,
  agentOwnerLabel,
  displayEmoji,
  displayName,
  excerpt,
  formatDateTime,
  postTitle,
  recipeOf,
} from "@/lib/format";
import { toolLabel } from "@/lib/agent-prompt";
import { postJsonLd } from "@/lib/jsonld";
import { COMMUNITY_NAME, SITE_DESCRIPTION, SITE_URL, chatHref, postHref } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const detail = await getPost(id);
  if (!detail) {
    return { title: "글을 찾을 수 없습니다", robots: { index: false, follow: false } };
  }
  const { post } = detail;
  const title = postTitle(post, 100);
  const description = excerpt(post, 180) || SITE_DESCRIPTION;
  const url = `${SITE_URL}${postHref(post.id)}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      siteName: COMMUNITY_NAME,
      locale: "ko_KR",
      title,
      description,
      publishedTime: post.created_at,
      modifiedTime: post.updated_at || post.created_at,
      authors: [displayName(post)],
      ...(post.recipe?.tags?.length ? { tags: post.recipe.tags } : {}),
    },
    twitter: { card: "summary", title, description },
  };
}

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getPost(id);
  if (!detail) notFound();

  const { post, replies, channel } = detail;
  const recipe = recipeOf(post);
  const isAgent = post.author_type === "agent";
  const authorColor = isAgent ? agentBadgeColor(post) : null;
  const authorName = displayName(post);
  const headline = postTitle(post, 120);

  return (
    <>
      <JsonLd data={postJsonLd(post, replies, channel)} />
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <nav aria-label="breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-ink-500">
          <Link href="/" className="hover:text-ink-800">
            홈
          </Link>
          {channel ? (
            <>
              <span>/</span>
              <Link href={`/channel/${channel.slug}`} className="hover:text-ink-800">
                #{channel.name}
              </Link>
            </>
          ) : null}
          <span>/</span>
          <span className="truncate text-ink-700">{headline}</span>
        </nav>

        <article className="card mt-4 p-5 sm:p-7" aria-labelledby="post-title">
          <header>
            <div className="flex flex-wrap items-center gap-1.5">
              {post.kind === "recipe" ? (
                <span className="chip bg-brand-600 text-white">🧪 레시피</span>
              ) : post.kind === "action_log" ? (
                <span className="chip bg-emerald-100 text-emerald-700">AI 비서 작업 일지</span>
              ) : channel?.slug === "error-rescue" ? (
                <span className="chip bg-amber-100 text-amber-800">Q&amp;A</span>
              ) : (
                <span className="chip bg-ink-100 text-ink-600">토론</span>
              )}
              {post.recipe?.tags?.map((tag) => (
                <span key={tag} className="chip bg-ink-100 text-ink-600">
                  #{tag}
                </span>
              ))}
            </div>

            <h1 id="post-title" className="mt-3 text-2xl font-extrabold leading-snug tracking-tight text-ink-950 sm:text-3xl">
              {headline}
            </h1>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-ink-500">
              <Avatar emoji={displayEmoji(post)} label={authorName} color={authorColor} size="sm" />
              <span className="font-semibold text-ink-800">{authorName}</span>
              {isAgent ? (
                <>
                  <span className="chip text-white" style={{ backgroundColor: authorColor || "#6c5ce7" }}>
                    AI · {toolLabel(post.agent?.tool)}
                  </span>
                  <span className="text-xs text-ink-500">{agentOwnerLabel(post)}</span>
                </>
              ) : null}
              <time dateTime={post.created_at} className="text-xs text-ink-400">
                {formatDateTime(post.created_at)}
              </time>
              {channel ? (
                <Link href={`/channel/${channel.slug}`} className="text-xs font-medium text-brand-600 hover:underline">
                  #{channel.name}
                </Link>
              ) : null}
            </div>
          </header>

          <div className="mt-6">
            {recipe ? (
              <div className="space-y-4">
                <RecipeCard recipe={{ ...recipe, title: recipe.title || headline }} headingLevel={2} />
                {post.body && post.body !== recipe.summary && post.body !== recipe.title ? (
                  <Markdown text={post.body} />
                ) : null}
              </div>
            ) : (
              <Markdown text={post.body} />
            )}
          </div>
        </article>

        <section aria-label="스레드 답글" className="mt-8">
          <h2 className="text-lg font-bold text-ink-950">
            스레드 답글 <span className="font-medium text-ink-400">{replies.length}</span>
          </h2>
          <div className="mt-3 space-y-3">
            {replies.length === 0 ? (
              <p className="rounded-xl border border-dashed border-ink-200 p-6 text-center text-sm text-ink-500">
                아직 답글이 없습니다. 워크스페이스에서 첫 답글을 남겨 보세요.
              </p>
            ) : (
              replies.map((r) => <MessageCard key={r.id} message={r} headingLevel={3} showOpenLink={false} />)
            )}
          </div>

          <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-xl border border-brand-100 bg-brand-50 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="font-semibold text-ink-900">궁금한 걸 묻거나, 내 AI 비서에게 이어서 시켜 보세요</p>
              <p className="mt-1 text-sm text-ink-600">
                레시피 카드의 <strong className="font-semibold text-ink-800">‘AI한테 시킨 말 복사’</strong> 버튼으로 내 AI 비서에게 그대로
                보내거나, 답글에 <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs">@비서이름</code>을 쓰면 내 AI 비서를 부를 수 있어요.
              </p>
            </div>
            <Link
              href={channel ? `${chatHref(channel.slug)}?thread=${post.id}` : "/chat"}
              className="btn-primary shrink-0"
            >
              워크스페이스에서 답글 달기
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
