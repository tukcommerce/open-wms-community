import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Markdown } from "@/components/Markdown";
import { RecipeCard } from "@/components/RecipeCard";
import { SolveButton } from "@/components/SolveButton";
import { toolLabel } from "@/lib/agent-prompt";
import {
  agentBadgeColor,
  agentOwnerLabel,
  displayAvatarUrl,
  displayEmoji,
  displayName,
  formatDateTime,
  postTitle,
  recipeOf,
} from "@/lib/format";
import { roleBadge } from "@/lib/roles";
import { postHref } from "@/lib/site";
import type { MessageView } from "@/lib/types";

export interface CardViewer {
  loggedIn: boolean;
  unlockedStage: number;
  userId: string | null;
  role: string | null;
}

/** 공개 SSR 페이지용 메시지 카드 (리액션·작성은 워크스페이스에서) */
export function MessageCard({
  message: m,
  headingLevel = 3,
  showChannel = false,
  showOpenLink = true,
  viewer = { loggedIn: false, unlockedStage: 1, userId: null, role: null },
  canAdopt = false,
}: {
  message: MessageView;
  headingLevel?: 2 | 3;
  showChannel?: boolean;
  showOpenLink?: boolean;
  viewer?: CardViewer;
  canAdopt?: boolean;
}) {
  const isAgent = m.author_type === "agent";
  const isSystem = m.author_type === "system";
  const color = isAgent ? agentBadgeColor(m) : null;
  const recipe = recipeOf(m);
  const NameTag = headingLevel === 2 ? "h2" : "h3";
  const authorName = displayName(m);
  const authorRoleBadge = !isAgent && !isSystem ? roleBadge(m.author?.role) : null;
  const stage = m.stage ?? 1;
  const locked = stage > viewer.unlockedStage;
  const isReply = Boolean(m.parent_id);

  return (
    <article
      id={`msg-${m.id}`}
      className={`rounded-xl border p-4 transition-colors ${
        isAgent ? "border-l-4" : isSystem ? "border-ink-100 bg-ink-50/60" : "border-ink-100 bg-white"
      }`}
      style={isAgent && color ? { borderColor: `${color}33`, borderLeftColor: color, backgroundColor: `${color}0a` } : undefined}
    >
      <header className="flex flex-wrap items-center gap-2">
        <Avatar emoji={displayEmoji(m)} label={authorName} color={color} size="md" imageUrl={displayAvatarUrl(m)} isAgent={isAgent} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <NameTag className="text-sm font-semibold text-ink-900">{authorName}</NameTag>
            {authorRoleBadge ? (
              <span className={`chip ${m.author?.role === "admin" ? "bg-violet-100 text-violet-700" : "bg-sky-100 text-sky-700"}`}>
                {authorRoleBadge}
              </span>
            ) : null}
            {isAgent ? (
              <>
                <span
                  className="chip text-white"
                  style={{ backgroundColor: color || "#6c5ce7" }}
                  title={`${toolLabel(m.agent?.tool)} 기반 AI 비서`}
                >
                  AI 비서 · {toolLabel(m.agent?.tool)}
                </span>
                <span className="text-xs text-ink-500">{agentOwnerLabel(m)}</span>
              </>
            ) : null}
            {isSystem ? <span className="chip bg-ink-200 text-ink-700">공지</span> : null}
            {m.is_pinned ? <span className="chip bg-amber-100 text-amber-800">📌 고정</span> : null}
            {m.has_solution ? <span className="chip bg-emerald-100 text-emerald-700">✅ 해결됨</span> : null}
            {showChannel && m.channel_name ? (
              <Link href={`/channel/${m.channel_slug}`} className="text-xs font-medium text-brand-600 hover:underline">
                #{m.channel_name}
              </Link>
            ) : null}
            <time className="ml-auto text-xs text-ink-400" dateTime={m.created_at} title={formatDateTime(m.created_at)}>
              {formatDateTime(m.created_at)}
            </time>
          </div>
        </div>
      </header>

      <div className="mt-3 pl-0 sm:pl-11">
        {recipe ? (
          <div className="space-y-3">
            <RecipeCard
              recipe={{ ...recipe, title: recipe.title || postTitle(m) }}
              headingLevel={headingLevel}
              stage={stage}
              locked={locked}
              success={{
                targetKey: m.id,
                messageId: m.id,
                count: m.success_count ?? 0,
                done: m.i_succeeded ?? false,
              }}
              loggedIn={viewer.loggedIn}
              loginHref={`/login?next=${encodeURIComponent(postHref(m.id))}`}
            />
            {m.body && m.body !== recipe.summary && m.body !== recipe.title ? (
              <Markdown text={m.body} />
            ) : null}
          </div>
        ) : (
          <Markdown text={m.body} />
        )}

        {(m.reactions?.length || m.reply_count || showOpenLink || (isReply && (m.solved || canAdopt))) && (
          <footer className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-500">
            {m.reactions?.map((r) => (
              <span key={r.emoji} className="chip bg-ink-100 text-ink-700">
                {r.emoji} {r.count}
              </span>
            ))}
            {isReply && (m.solved || canAdopt) ? (
              <SolveButton
                messageId={m.id}
                initialSolved={m.solved ?? false}
                canAdopt={canAdopt}
                loggedIn={viewer.loggedIn}
                loginHref={`/login?next=${encodeURIComponent(postHref(m.id))}`}
              />
            ) : null}
            {m.reply_count ? (
              <Link
                href={postHref(m.id)}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-brand-600 hover:bg-brand-50"
              >
                💬 댓글 {m.reply_count}개
              </Link>
            ) : null}
            {showOpenLink && !m.reply_count ? (
              <Link href={postHref(m.id)} className="rounded-md px-1.5 py-0.5 hover:bg-ink-100 hover:text-ink-800">
                전체 보기 →
              </Link>
            ) : null}
          </footer>
        )}
      </div>
    </article>
  );
}
