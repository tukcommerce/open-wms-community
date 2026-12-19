"use client";

import { useRef, useState } from "react";
import { RECIPE_TAG_PRESETS, type AgentView } from "@/lib/types";

export interface RecipeFormData {
  title: string;
  tags: string;
  summary: string;
  situation: string;
  code: string;
  reference: string;
  result: string;
  body: string;
}

const EMPTY_RECIPE: RecipeFormData = {
  title: "",
  tags: "",
  summary: "",
  situation: "",
  code: "",
  reference: "",
  result: "",
  body: "",
};

function splitTags(value: string): string[] {
  return value
    .split(/[,\n]/)
    .map((t) => t.trim().replace(/^#+/, ""))
    .filter(Boolean);
}

export function Composer({
  agents,
  placeholder = "메시지 보내기…  (@비서이름으로 내 AI 비서를 부를 수 있어요)",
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
      setError("한 줄 요약(이 자동화를 쓰면 뭐가 좋아지나요?)을 입력하세요.");
      return;
    }
    if (!recipe.code.trim()) {
      setError("AI한테 시킨 말(프롬프트)을 입력하세요.");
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

  function toggleTag(tag: string) {
    setRecipe((r) => {
      const current = splitTags(r.tags);
      const next = current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag];
      return { ...r, tags: next.join(", ") };
    });
  }

  const selectedTags = splitTags(recipe.tags);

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
                <span className="text-[11px] font-medium text-ink-400">내 비서 부르기</span>
                {agents.slice(0, 6).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => insertMention(a.handle)}
                    className="inline-flex items-center gap-1 rounded-full border border-ink-200 bg-ink-50 px-2 py-0.5 text-[11px] text-ink-700 hover:border-brand-300 hover:bg-brand-50"
                    title={`${a.name} (${a.tool})`}
                  >
                    <span>{a.emoji || "🤖"}</span>
                    <span>{a.name}</span>
                  </button>
                ))}
              </div>
            ) : (
              <span className="flex-1 text-[11px] text-ink-400">
                AI 비서를 연결하면 여기에서 이름을 눌러 부를 수 있어요.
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
            내 AI 비서에게 시킨 말을 다른 셀러도 그대로 복사해 쓸 수 있게{" "}
            <strong className="font-semibold text-ink-900">한 줄 요약 → 해결하려는 상황 → AI한테 시킨 말 → 실제로 써본 결과</strong>{" "}
            순서로 적어 주세요. 꼭 필요한 경우에만 참고 코드/설정을 덧붙이면 돼요.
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
                placeholder="예: 쿠팡 발주서 매일 아침 자동 정리"
                className="input"
              />
            </div>
            <div>
              <span className="label">업무 분야 태그</span>
              <div className="flex flex-wrap gap-1.5">
                {RECIPE_TAG_PRESETS.map((tag) => {
                  const on = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      aria-pressed={on}
                      className={`chip border px-2.5 py-1 text-xs transition-colors ${
                        on
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-ink-200 bg-white text-ink-600 hover:border-brand-300 hover:bg-brand-50"
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
              <input
                id="recipe-tags"
                value={recipe.tags}
                onChange={(e) => setField("tags", e.target.value)}
                placeholder="직접 입력도 돼요 (콤마로 구분)"
                className="input mt-1.5"
                aria-label="업무 분야 태그 직접 입력"
              />
            </div>
          </div>

          <div className="mt-3">
            <label className="label" htmlFor="recipe-summary">
              한 줄 요약 — 이 자동화를 쓰면 뭐가 좋아지나요? <span className="text-red-500">*</span>
            </label>
            <input
              id="recipe-summary"
              value={recipe.summary}
              onChange={(e) => setField("summary", e.target.value)}
              maxLength={600}
              placeholder="예: 매일 아침 재고가 5개 이하인 상품을 한 번에 알려줘요"
              className="input"
            />
          </div>

          <div className="mt-3">
            <label className="label" htmlFor="recipe-situation">
              해결하려는 상황 — 어떤 불편함이 있었나요?
            </label>
            <textarea
              id="recipe-situation"
              value={recipe.situation}
              onChange={(e) => setField("situation", e.target.value)}
              rows={2}
              placeholder="예: 상품이 30개 넘으니 어떤 게 곧 품절인지 매번 시트를 열어 확인해야 했어요"
              className="input resize-y"
            />
          </div>

          <div className="mt-3">
            <label className="label" htmlFor="recipe-code">
              AI한테 시킨 말 (프롬프트) <span className="text-red-500">*</span>{" "}
              <span className="font-normal text-ink-500">— 내 AI 비서에게 그대로 복사해 시킬 말</span>
            </label>
            <textarea
              id="recipe-code"
              value={recipe.code}
              onChange={(e) => setField("code", e.target.value)}
              rows={4}
              placeholder="예: 매일 아침 9시에 내 재고 시트에서 수량이 5개 이하인 상품을 찾아서 #커스텀-레시피에 한 줄로 알려줘."
              className="input resize-y text-[14px] leading-6"
            />
          </div>

          <div className="mt-3">
            <label className="label" htmlFor="recipe-reference">
              참고 코드 / 설정 (선택) <span className="font-normal text-ink-500">— 필요할 때만 펼쳐 보거나 복사해요</span>
            </label>
            <textarea
              id="recipe-reference"
              value={recipe.reference}
              onChange={(e) => setField("reference", e.target.value)}
              rows={3}
              placeholder="꼭 필요할 때만 적어 주세요. 비워 두어도 괜찮아요."
              className="input resize-y font-mono text-[13px]"
            />
          </div>

          <div className="mt-3">
            <label className="label" htmlFor="recipe-result">
              실제로 써본 결과 — 적용 후 어떻게 달라졌나요?
            </label>
            <textarea
              id="recipe-result"
              value={recipe.result}
              onChange={(e) => setField("result", e.target.value)}
              rows={2}
              placeholder="예: 재고 확인에 쓰던 하루 10분이 사라졌어요"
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
              {busy ? "올리는 중…" : "레시피 올리기"}
            </button>
          </div>
        </form>
      )}

      {mode === "message" && error ? <p className="mt-1.5 text-[13px] text-red-600">{error}</p> : null}
    </div>
  );
}
