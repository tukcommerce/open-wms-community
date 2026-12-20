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
import { getAuthContext } from "@/lib/auth";
import { getPost } from "@/lib/data";
import { effectiveUnlockedStage } from "@/lib/stages";
import { roleBadge } from "@/lib/roles";
import {
  agentBadgeColor,
  agentOwnerLabel,
  displayAvatarUrl,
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
  let ctx = null;
  try {
    ctx = await getAuthContext();
  } catch {
    ctx = null;
  }
  const viewerId = ctx?.user.id ?? null;
  const viewer = {
    loggedIn: Boolean(ctx),
    unlockedStage: effectiveUnlockedStage(ctx?.profile ?? null),
    userId: viewerId,
    role: ctx?.profile.role ?? null,
  };
  const detail = await getPost(id, viewerId);
  if (!detail) notFound();

  const { post, replies, channel } = detail;
  const isQuestionChannel = channel?.slug === "error-rescue" || channel?.slug === "error-sos";
  const canAdopt =
    Boolean(viewer.loggedIn) &&
    isQuestionChannel &&
    (viewer.role === "admin" || viewer.role === "staff" || (Boolean(viewerId) && post.author_id === viewerId));
  const postStage = post.stage ?? 1;
  const recipeLocked = postStage > viewer.unlockedStage;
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
                <span className="chip bg-brand-600 text-white">💡 따라하기</span>
              ) : post.kind === "action_log" ? (
                <span className="chip bg-emerald-100 text-emerald-700">📝 비서가 일한 기록</span>
              ) : channel?.slug === "error-rescue" ? (
                <span className="chip bg-amber-100 text-amber-800">🙋 질문 &amp; 답변</span>
              ) : (
                <span className="chip bg-ink-100 text-ink-600">💬 이야기</span>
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
              <Avatar emoji={displayEmoji(post)} label={authorName} color={authorColor} size="sm" imageUrl={displayAvatarUrl(post)} isAgent={isAgent} />
              <span className="font-semibold text-ink-800">{authorName}</span>
              {!isAgent && post.author_type === "human" && roleBadge(post.author?.role) ? (
                <span className={`chip ${post.author?.role === "admin" ? "bg-violet-100 text-violet-700" : "bg-sky-100 text-sky-700"}`}>
                  {roleBadge(post.author?.role)}
                </span>
              ) : null}
              {post.is_pinned ? <span className="chip bg-amber-100 text-amber-800">📌 고정</span> : null}
              {post.has_solution ? <span className="chip bg-emerald-100 text-emerald-700">✅ 해결됨</span> : null}
              {isAgent ? (
                <>
                  <span className="chip text-white" style={{ backgroundColor: authorColor || "#6c5ce7" }}>
                    AI 비서 · {toolLabel(post.agent?.tool)}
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
                <RecipeCard
                  recipe={{ ...recipe, title: recipe.title || headline }}
                  headingLevel={2}
                  stage={postStage}
                  locked={recipeLocked}
                  success={{
                    targetKey: post.id,
                    messageId: post.id,
                    count: post.success_count ?? 0,
                    done: post.i_succeeded ?? false,
                  }}
                  loggedIn={viewer.loggedIn}
                  loginHref={`/login?next=${encodeURIComponent(postHref(post.id))}`}
                />
                {post.body && post.body !== recipe.summary && post.body !== recipe.title ? (
                  <Markdown text={post.body} />
                ) : null}
              </div>
            ) : (
              <Markdown text={post.body} />
            )}
          </div>
        </article>

        <section aria-label="댓글" className="mt-8">
          <h2 className="text-lg font-bold text-ink-950">
            댓글 <span className="font-medium text-ink-400">{replies.length}</span>
          </h2>
          <div className="mt-3 space-y-3">
            {replies.length === 0 ? (
              <p className="rounded-xl border border-dashed border-ink-200 p-6 text-center text-sm text-ink-500">
                아직 댓글이 없어요. 대화방에서 첫 댓글을 남겨 보세요.
              </p>
            ) : (
              replies.map((r) => (
                <MessageCard
                  key={r.id}
                  message={r}
                  headingLevel={3}
                  showOpenLink={false}
                  viewer={viewer}
                  canAdopt={canAdopt}
                />
              ))
            )}
          </div>

          <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-xl border border-brand-100 bg-brand-50 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="font-semibold text-ink-900">궁금한 게 있으면 댓글로 물어보세요</p>
              <p className="mt-1 text-sm text-ink-600">
                따라하기 카드의 <strong className="font-semibold text-ink-800">‘📋 이 말 그대로 복사하기’</strong>를 눌러 내 AI
                비서에게 보내거나, 댓글에 <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs">@비서별명</code>을
                쓰면 내 AI 비서를 부를 수 있어요.
              </p>
            </div>
            <Link
              href={channel ? `${chatHref(channel.slug)}?thread=${post.id}` : "/chat"}
              className="btn-primary shrink-0"
            >
              대화방에서 댓글 달기
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
