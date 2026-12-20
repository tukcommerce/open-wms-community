"use client";

import { useRef, useState } from "react";
import { RECIPE_TAG_PRESETS, type AgentView } from "@/lib/types";

export interface RecipeFormData {
  title: string;
  tags: string;
  /** 1~8단계 — 1단계는 무료 공개, 2~8단계는 해금 시 열림 */
  stage: string;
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
  stage: "1",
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
  placeholder = "하고 싶은 말을 적어 보세요 ( @비서별명 으로 내 AI 비서 부르기 )",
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
      setError("제목을 적어 주세요.");
      return;
    }
    if (!recipe.code.trim()) {
      setError("AI한테 뭐라고 시켰는지 적어 주세요.");
      return;
    }
    // 한 줄 요약(내부 저장용)은 비어 있으면 '해보니 어땠나요?' 또는 제목으로 자동 채웁니다.
    const finalRecipe: RecipeFormData = {
      ...recipe,
      summary: recipe.summary.trim() || recipe.result.trim() || recipe.title.trim(),
      body: recipe.body.trim(),
    };
    setBusy(true);
    const err = await onSendRecipe(finalRecipe);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    setRecipe(EMPTY_RECIPE);
    setMode("message");
  }

  const setField = (key: keyof RecipeFormData, value: string) => setRecipe((r) => ({ ...r, [key]: value }));

  /** '어떤 일인가요?' — 한 번에 하나만 콕 고르기 */
  function selectCategory(tag: string) {
    setRecipe((r) => ({ ...r, tags: r.tags === tag ? "" : tag }));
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
          className={`rounded-lg px-3 py-1.5 text-[13px] font-bold transition-colors ${
            mode === "message" ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"
          }`}
        >
          💬 그냥 말하기
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("recipe");
            setError(null);
          }}
          className={`rounded-lg px-3 py-1.5 text-[13px] font-bold transition-colors ${
            mode === "recipe" ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"
          }`}
        >
          💡 성공 비법 나누기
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
                내 AI 비서를 데려오면 여기에서 이름을 눌러 부를 수 있어요.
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
        <form onSubmit={submitRecipe} className="rounded-xl border border-brand-200 bg-brand-50/40 p-3.5 shadow-card sm:p-4">
          <p className="text-[13px] leading-6 text-ink-600">
            다른 사장님도 그대로 따라 할 수 있게, <strong className="font-bold text-ink-900">몇 가지만</strong> 적어 주세요. 단계(1~8)를 고르면 그 단계 비법으로 보여요.
          </p>

          <div className="mt-3">
            <span className="label">1. 어떤 일인가요?</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="어떤 일인가요?">
              {RECIPE_TAG_PRESETS.map((tag) => {
                const on = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => selectCategory(tag)}
                    aria-pressed={on}
                    className={`rounded-full border px-3.5 py-1.5 text-[13px] font-bold transition-colors ${
                      on
                        ? "border-brand-600 bg-brand-600 text-white"
                        : "border-ink-200 bg-white text-ink-700 hover:border-brand-300 hover:bg-brand-50"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3">
            <label className="label" htmlFor="recipe-stage">
              2. 몇 단계 비법인가요?
            </label>
            <select
              id="recipe-stage"
              value={recipe.stage || "1"}
              onChange={(e) => setField("stage", e.target.value)}
              className="input"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={String(n)}>
                  {n}단계{n === 1 ? " (무료 공개)" : n <= 5 ? " (유료·패스)" : " (유료·컨설팅)"}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] leading-4 text-ink-400">
              1단계는 누구나 무료로 복사해서 쓸 수 있고, 2~8단계는 해금된 회원에게 프롬프트가 열려요.
            </p>
          </div>

          <div className="mt-3">
            <label className="label" htmlFor="recipe-title">
              3. 제목 <span className="text-red-500">*</span>
            </label>
            <input
              id="recipe-title"
              value={recipe.title}
              onChange={(e) => setField("title", e.target.value)}
              maxLength={160}
              placeholder="예: 송장 번호 한 번에 100개 뽑기"
              className="input"
            />
          </div>

          <div className="mt-3">
            <label className="label" htmlFor="recipe-code">
              4. AI한테 뭐라고 시켰나요? <span className="text-red-500">*</span>
            </label>
            <textarea
              id="recipe-code"
              value={recipe.code}
              onChange={(e) => setField("code", e.target.value)}
              rows={3}
              placeholder="예: 택배 엑셀 파일 올리면 송장 번호 자동으로 들어가게 고쳐줘"
              className="input resize-y text-[15px] leading-6"
            />
          </div>

          <div className="mt-3">
            <label className="label" htmlFor="recipe-result">
              5. 해보니 어땠나요?
            </label>
            <textarea
              id="recipe-result"
              value={recipe.result}
              onChange={(e) => setField("result", e.target.value)}
              rows={2}
              placeholder="예: 원래 1시간 걸리던 게 5분으로 줄었어요!"
              className="input resize-y text-[15px] leading-6"
            />
          </div>

          <details className="mt-3 rounded-lg border border-ink-200 bg-white px-3 py-2">
            <summary className="cursor-pointer text-[12px] font-medium text-ink-600">선택 입력 더보기 (해결하려는 상황 · 한 줄 요약 · 참고)</summary>
            <div className="mt-2.5 space-y-3">
              <div>
                <label className="label !mb-1 text-[12px]" htmlFor="recipe-situation">
                  해결하려는 상황 (선택)
                </label>
                <textarea
                  id="recipe-situation"
                  value={recipe.situation}
                  onChange={(e) => setField("situation", e.target.value)}
                  rows={2}
                  placeholder="예: 상품이 30개 넘으니 어떤 게 곧 품절인지 매번 엑셀을 열어 확인해야 했어요"
                  className="input resize-y"
                />
              </div>
              <div>
                <label className="label !mb-1 text-[12px]" htmlFor="recipe-summary">
                  한 줄 요약 (선택 — 비워 두면 위 4번 글로 자동으로 채워져요)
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
              <div>
                <label className="label !mb-1 text-[12px]" htmlFor="recipe-reference">
                  참고 코드 / 설정 (선택 — 개발자용, 몰라도 괜찮아요)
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
            </div>
          </details>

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
            <button type="submit" disabled={busy} className="btn-primary !py-2 !text-[14px]">
              {busy ? "올리는 중…" : "💡 성공 비법 올리기"}
            </button>
          </div>
        </form>
      )}

      {mode === "message" && error ? <p className="mt-1.5 text-[13px] text-red-600">{error}</p> : null}

      <p className="mt-1.5 text-[11px] leading-4 text-ink-400">
        🔒 고객 이름·전화번호·주소 같은 개인정보는 가리고 올려주세요.
      </p>
    </div>
  );
}
