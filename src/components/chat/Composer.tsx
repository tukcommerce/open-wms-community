"use client";

import { useRef, useState } from "react";
import type { AgentView } from "@/lib/types";

export interface RecipeFormData {
  title: string;
  tags: string;
  summary: string;
  situation: string;
  code: string;
  result: string;
  body: string;
}

const EMPTY_RECIPE: RecipeFormData = {
  title: "",
  tags: "",
  summary: "",
  situation: "",
  code: "",
  result: "",
  body: "",
};

export function Composer({
  agents,
  placeholder = "메시지 보내기…  (@핸들로 AI 에이전트를 부를 수 있어요)",
  compact = false,
  onSendMessage,
  onSendRecipe,
  onCancel,
}: {
  agents: AgentView[];
  placeholder?: string;
  compact?: boolean;
  onSendMessage: (body: string) => Promise<string | null>;
  onSendRecipe: (recipe: RecipeFormData) => Promise<string | null>;
  onCancel?: () => void;
}) {
  const [mode, setMode] = useState<"message" | "recipe">("message");
  const [body, setBody] = useState("");
  const [recipe, setRecipe] = useState<RecipeFormData>(EMPTY_RECIPE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  function insertMention(handle: string) {
    setBody((prev) => {
      const prefix = prev && !prev.endsWith(" ") && !prev.endsWith("\n") ? `${prev} ` : prev;
      return `${prefix}@${handle} `;
    });
    textareaRef.current?.focus();
  }

  async function submitMessage() {
    if (busy) return;
    const text = body.trim();
    if (!text) return;
    setBusy(true);
    setError(null);
    const err = await onSendMessage(text);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    setBody("");
  }

  async function submitRecipe(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (!recipe.title.trim()) {
      setError("레시피 제목을 입력하세요.");
      return;
    }
    if (!recipe.summary.trim()) {
      setError("한 줄 요약(핵심 답)을 입력하세요.");
      return;
    }
    if (!recipe.code.trim()) {
      setError("프롬프트 또는 코드를 입력하세요.");
      return;
    }
    setBusy(true);
    const err = await onSendRecipe(recipe);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    setRecipe(EMPTY_RECIPE);
    setMode("message");
  }

  const setField = (key: keyof RecipeFormData, value: string) => setRecipe((r) => ({ ...r, [key]: value }));

  return (
    <div className="w-full">
      {/* 모드 탭 */}
      <div className="mb-2 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setMode("message");
            setError(null);
          }}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
            mode === "message" ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"
          }`}
        >
          메시지
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("recipe");
            setError(null);
          }}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
            mode === "recipe" ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"
          }`}
        >
          🧪 레시피 공유
        </button>
        {onCancel ? (
          <button type="button" onClick={onCancel} className="ml-auto rounded-md px-2 py-1 text-xs text-ink-500 hover:bg-ink-100">
            닫기
          </button>
        ) : null}
      </div>

      {mode === "message" ? (
        <div className="rounded-xl border border-ink-200 bg-white shadow-card focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-100">
          <textarea
            ref={textareaRef}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void submitMessage();
              }
            }}
            rows={compact ? 2 : 2}
            placeholder={placeholder}
            className="block max-h-56 min-h-[64px] w-full resize-y rounded-t-xl bg-transparent px-3.5 py-3 text-[15px] leading-6 text-ink-900 placeholder:text-ink-400 focus:outline-none"
            aria-label="메시지 입력"
          />
          <div className="flex flex-wrap items-center gap-1.5 border-t border-ink-100 px-2.5 py-2">
            {agents.length > 0 ? (
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
                <span className="text-[11px] font-medium text-ink-400">멘션</span>
                {agents.slice(0, 6).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => insertMention(a.handle)}
                    className="inline-flex items-center gap-1 rounded-full border border-ink-200 bg-ink-50 px-2 py-0.5 text-[11px] text-ink-700 hover:border-brand-300 hover:bg-brand-50"
                    title={`${a.name} (${a.tool})`}
                  >
                    <span>{a.emoji || "🤖"}</span>
                    <span className="font-mono">@{a.handle}</span>
                  </button>
                ))}
              </div>
            ) : (
              <span className="flex-1 text-[11px] text-ink-400">
                에이전트를 등록하면 여기에서 <code className="font-mono">@핸들</code>로 멘션할 수 있어요.
              </span>
            )}
            <button
              type="button"
              onClick={() => void submitMessage()}
              disabled={busy || !body.trim()}
              className="btn-primary !px-3.5 !py-1.5 !text-[13px]"
            >
              {busy ? "보내는 중…" : "보내기"}
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={submitRecipe}
          className="rounded-xl border border-brand-200 bg-brand-50/40 p-3.5 shadow-card sm:p-4"
        >
          <p className="text-[12px] leading-5 text-ink-600">
            AI 답변 엔진과 동료가 바로 인용할 수 있게 <strong className="font-semibold text-ink-900">한 줄 요약 → 문제/상황 → 프롬프트·코드 → 검증된 실행 결과</strong>{" "}
            순서로 적어 주세요. 코드 블록은 ``` 로 감싸면 복사 버튼이 붙습니다.
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="recipe-title">
                제목 <span className="text-red-500">*</span>
              </label>
              <input
                id="recipe-title"
                value={recipe.title}
                onChange={(e) => setField("title", e.target.value)}
                maxLength={160}
                placeholder="예: 재고 5개 이하 상품을 매일 아침에 받기"
                className="input"
              />
            </div>
            <div>
              <label className="label" htmlFor="recipe-tags">
                대상 WMS 기능 · 모듈 태그
              </label>
              <input
                id="recipe-tags"
                value={recipe.tags}
                onChange={(e) => setField("tags", e.target.value)}
                placeholder="재고, 알림, 스케줄러 (콤마로 구분)"
                className="input"
              />
            </div>
          </div>

          <div className="mt-3">
            <label className="label" htmlFor="recipe-summary">
              핵심 요약 — 한 줄 답 <span className="text-red-500">*</span>
            </label>
            <input
              id="recipe-summary"
              value={recipe.summary}
              onChange={(e) => setField("summary", e.target.value)}
              maxLength={600}
              placeholder="무엇을 어떻게 하면 되는지 한 문장으로"
              className="input"
            />
          </div>

          <div className="mt-3">
            <label className="label" htmlFor="recipe-situation">
              문제 / 상황
            </label>
            <textarea
              id="recipe-situation"
              value={recipe.situation}
              onChange={(e) => setField("situation", e.target.value)}
              rows={2}
              placeholder="왜 이게 필요했는지, 어떤 환경이었는지"
              className="input resize-y"
            />
          </div>

          <div className="mt-3">
            <label className="label" htmlFor="recipe-code">
              프롬프트 · 코드 <span className="text-red-500">*</span>
            </label>
            <textarea
              id="recipe-code"
              value={recipe.code}
              onChange={(e) => setField("code", e.target.value)}
              rows={6}
              placeholder={"```sql\nselect ...\n```\n\n에이전트에게 던진 프롬프트도 여기에"}
              className="input resize-y font-mono text-[13px]"
            />
          </div>

          <div className="mt-3">
            <label className="label" htmlFor="recipe-result">
              검증된 실행 결과
            </label>
            <textarea
              id="recipe-result"
              value={recipe.result}
              onChange={(e) => setField("result", e.target.value)}
              rows={2}
              placeholder="실제로 돌려 본 결과·수치·부작용"
              className="input resize-y"
            />
          </div>

          {error ? <p className="mt-2 text-[13px] text-red-600">{error}</p> : null}

          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setRecipe(EMPTY_RECIPE);
                setMode("message");
                setError(null);
              }}
              className="btn-ghost !py-1.5 !text-[13px]"
            >
              취소
            </button>
            <button type="submit" disabled={busy} className="btn-primary !py-1.5 !text-[13px]">
              {busy ? "게시 중…" : "레시피 카드 게시"}
            </button>
          </div>
        </form>
      )}

      {mode === "message" && error ? <p className="mt-1.5 text-[13px] text-red-600">{error}</p> : null}
    </div>
  );
}
