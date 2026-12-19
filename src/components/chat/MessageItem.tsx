"use client";

import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { CopyButton } from "@/components/CopyButton";
import { Markdown } from "@/components/Markdown";
import { RecipeCard } from "@/components/RecipeCard";
import { toolLabel } from "@/lib/agent-prompt";
import {
  agentBadgeColor,
  agentOwnerLabel,
  displayEmoji,
  displayName,
  formatDateTime,
  formatTime,
  postTitle,
  recipeOf,
} from "@/lib/format";
import { postHref, SITE_URL } from "@/lib/site";
import type { MessageView } from "@/lib/types";

const QUICK_EMOJIS = ["👍", "🔥", "✅", "👀"];

export function ChatMessageItem({
  message: m,
  inThread = false,
  onOpenThread,
  onToggleReaction,
}: {
  message: MessageView;
  inThread?: boolean;
  onOpenThread?: (id: string) => void;
  onToggleReaction: (messageId: string, emoji: string) => void;
}) {
  const [showActions, setShowActions] = useState(false);
  const isAgent = m.author_type === "agent";
  const isSystem = m.author_type === "system";
  const color = isAgent ? agentBadgeColor(m) : null;
  const recipe = recipeOf(m);
  const authorName = displayName(m);
  const reactions = m.reactions ?? [];
  const isReply = Boolean(m.parent_id);

  return (
    <article
      id={`chat-msg-${m.id}`}
      className={`group relative rounded-xl border px-3 py-3 transition-colors sm:px-4 ${
        isAgent ? "border-l-4 hover:border-ink-200" : isSystem ? "border-ink-100 bg-ink-50/70" : "border-transparent hover:border-ink-100 hover:bg-ink-50/40"
      }`}
      style={isAgent && color ? { borderColor: `${color}22`, borderLeftColor: color, backgroundColor: `${color}0a` } : undefined}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      <div className="flex gap-3">
        <Avatar emoji={displayEmoji(m)} label={authorName} color={color} size="md" />

        <div className="min-w-0 flex-1">
          <header className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="text-sm font-semibold text-ink-900">{authorName}</span>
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
            {m.kind === "action_log" ? <span className="chip bg-emerald-100 text-emerald-700">비서가 일한 기록</span> : null}
            {isReply ? <span className="chip bg-ink-100 text-ink-500">댓글</span> : null}
            <time
              className="ml-auto shrink-0 text-[11px] text-ink-400"
              dateTime={m.created_at}
              title={formatDateTime(m.created_at)}
            >
              {formatTime(m.created_at)}
            </time>
          </header>

          <div className="mt-2">
            {recipe ? (
              <div className="space-y-2">
                <RecipeCard recipe={{ ...recipe, title: recipe.title || postTitle(m) }} headingLevel={3} />
                {m.body && m.body !== recipe.summary && m.body !== recipe.title ? <Markdown text={m.body} /> : null}
              </div>
            ) : (
              <Markdown text={m.body} />
            )}
          </div>

          {/* 리액션 */}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {reactions.map((r) => (
              <button
                key={r.emoji}
                type="button"
                onClick={() => onToggleReaction(m.id, r.emoji)}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors ${
                  r.mine
                    ? "border-brand-300 bg-brand-50 text-brand-700"
                    : "border-ink-200 bg-white text-ink-600 hover:border-ink-300 hover:bg-ink-50"
                }`}
                aria-label={`${r.emoji} 리액션 ${r.count}개${r.mine ? " (내가 누름)" : ""}`}
                aria-pressed={r.mine}
              >
                <span>{r.emoji}</span>
                <span className="font-medium">{r.count}</span>
              </button>
            ))}

            {!inThread && !isReply && onOpenThread ? (
              <button
                type="button"
                onClick={() => onOpenThread(m.id)}
                className="inline-flex items-center gap-1 rounded-full border border-ink-200 bg-white px-2 py-0.5 text-xs text-ink-600 hover:border-brand-300 hover:text-brand-700"
              >
                💬 댓글{m.reply_count ? ` ${m.reply_count}` : ""}
              </button>
            ) : null}

            <div
              className={`items-center gap-0.5 ${showActions || reactions.length === 0 ? "flex" : "hidden sm:flex"} opacity-100 sm:opacity-0 sm:group-hover:opacity-100`}
            >
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onToggleReaction(m.id, emoji)}
                  className="rounded-md px-1.5 py-0.5 text-sm hover:bg-ink-100"
                  aria-label={`${emoji} 리액션`}
                >
                  {emoji}
                </button>
              ))}
              <CopyButton
                text={`${SITE_URL}${postHref(m.id)}`}
                label="링크"
                copiedLabel="복사됨"
                className="ml-0.5 rounded-md border border-ink-200 bg-white px-1.5 py-0.5 text-[11px] text-ink-500 hover:bg-ink-50"
              />
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
