"use client";

import { Composer, type RecipeFormData } from "@/components/chat/Composer";
import { ChatMessageItem, type ChatMessageViewer } from "@/components/chat/MessageItem";
import type { AgentView, MessageView } from "@/lib/types";

const DEFAULT_VIEWER: ChatMessageViewer = { loggedIn: false, unlockedStage: 1, userId: null, role: null };

export function ThreadPanel({
  loading,
  parent,
  replies,
  agents,
  viewer = DEFAULT_VIEWER,
  canAdopt = false,
  onSolved,
  onClose,
  onToggleReaction,
  onSendReply,
  onSendRecipeReply,
}: {
  loading: boolean;
  parent: MessageView | null;
  replies: MessageView[];
  agents: AgentView[];
  viewer?: ChatMessageViewer;
  canAdopt?: boolean;
  onSolved?: () => void;
  onClose: () => void;
  onToggleReaction: (messageId: string, emoji: string) => void;
  onSendReply: (body: string) => Promise<string | null>;
  onSendRecipeReply: (recipe: RecipeFormData) => Promise<string | null>;
}) {
  return (
    <section
      className="flex h-full w-full flex-col border-l border-ink-100 bg-white lg:w-[400px] lg:shrink-0"
      aria-label="댓글 패널"
    >
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-ink-100 px-4">
        <div>
          <h2 className="text-[15px] font-bold text-ink-900">댓글</h2>
          <p className="text-[11px] text-ink-400">댓글 {replies.length}개</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1.5 text-ink-500 hover:bg-ink-100 hover:text-ink-900"
          aria-label="댓글 닫기"
        >
          ✕
        </button>
      </header>

      <div className="scrollbar-thin flex-1 space-y-2 overflow-y-auto px-2 py-3 sm:px-3">
        {loading && !parent ? (
          <p className="px-2 py-6 text-center text-sm text-ink-400">댓글을 불러오는 중…</p>
        ) : !parent ? (
          <p className="px-2 py-6 text-center text-sm text-ink-500">글을 찾을 수 없어요.</p>
        ) : (
          <>
            <ChatMessageItem message={parent} inThread viewer={viewer} onToggleReaction={onToggleReaction} />
            <div className="flex items-center gap-2 px-2 py-1">
              <hr className="flex-1 border-ink-100" />
              <span className="text-[11px] font-medium text-ink-400">{replies.length}개 댓글</span>
              <hr className="flex-1 border-ink-100" />
            </div>
            {replies.length === 0 ? (
              <p className="px-2 py-4 text-center text-[13px] text-ink-400">첫 댓글을 남겨 보세요.</p>
            ) : (
              replies.map((r) => (
                <ChatMessageItem
                  key={r.id}
                  message={r}
                  inThread
                  viewer={viewer}
                  canAdopt={canAdopt}
                  onSolved={onSolved}
                  onToggleReaction={onToggleReaction}
                />
              ))
            )}
          </>
        )}
      </div>

      {parent ? (
        <div className="shrink-0 border-t border-ink-100 bg-white px-2.5 py-3 sm:px-3">
          <Composer
            agents={agents}
            compact
            placeholder="댓글 달기…  (@비서별명으로 내 AI 비서 부르기)"
            onSendMessage={onSendReply}
            onSendRecipe={onSendRecipeReply}
            onCancel={onClose}
          />
        </div>
      ) : null}
    </section>
  );
}
