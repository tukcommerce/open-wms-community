import { CopyButton } from "@/components/CopyButton";
import { Markdown } from "@/components/Markdown";
import type { Recipe } from "@/lib/types";

/** 마크다운 코드 펜스(```)를 걷어내고 복사하기 좋은 평문으로 */
function toPlainCopy(md: string): string {
  return md
    .replace(/```[a-zA-Z0-9_+-]*\n?/g, "")
    .replace(/```/g, "")
    .trim();
}

/**
 * 셀러용 레시피 카드 — AEO/GEO 기준은 유지하되 라벨은 비개발자 셀러 언어로:
 * 한 줄 요약(이 자동화를 쓰면) → 해결하려는 상황 → AI한테 시킨 말 → (선택) 참고 코드 → 실제로 써본 결과.
 * 가장 눈에 띄는 버튼은 "AI한테 시킨 말 복사".
 */
export function RecipeCard({
  recipe,
  headingLevel = 3,
  className = "",
}: {
  recipe: Recipe;
  headingLevel?: 2 | 3;
  className?: string;
}) {
  const H = headingLevel === 2 ? "h2" : "h3";
  const Sub = headingLevel === 2 ? "h3" : "h4";
  const tags = recipe.tags ?? [];
  const promptText = recipe.code ? toPlainCopy(recipe.code) : "";

  return (
    <article
      className={`overflow-hidden rounded-xl border border-brand-100 bg-white shadow-card ${className}`}
      aria-label={`레시피 카드: ${recipe.title || recipe.summary || "레시피"}`}
      data-kind="recipe"
    >
      <header className="border-b border-brand-100 bg-gradient-to-r from-brand-50 to-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="chip bg-brand-600 text-white">🧪 레시피</span>
          {tags.map((tag) => (
            <span key={tag} className="chip bg-white text-ink-600 ring-1 ring-inset ring-ink-200">
              #{tag}
            </span>
          ))}
        </div>
        {recipe.title ? <H className="mt-2 text-lg font-bold leading-snug text-ink-900">{recipe.title}</H> : null}
        {promptText ? (
          <div className="mt-3">
            <CopyButton
              text={promptText}
              label="AI한테 시킨 말 복사"
              copiedLabel="복사 완료! 내 AI 비서에게 붙여넣으세요"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-bold text-white shadow-card transition-colors hover:bg-brand-700 sm:w-auto"
            />
          </div>
        ) : null}
      </header>

      <div className="space-y-4 px-4 py-4">
        {recipe.summary ? (
          <section aria-label="한 줄 요약" className="rounded-lg border border-brand-200 bg-brand-50/70 px-3.5 py-3">
            <Sub className="text-[11px] font-semibold uppercase tracking-wide text-brand-700">
              한 줄 요약 · 이 자동화를 쓰면
            </Sub>
            <p className="mt-1 text-[15px] font-medium leading-7 text-ink-900">{recipe.summary}</p>
          </section>
        ) : null}

        {recipe.situation ? (
          <section aria-label="해결하려는 상황">
            <Sub className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
              해결하려는 상황 · 어떤 불편함이 있었나요?
            </Sub>
            <div className="mt-1">
              <Markdown text={recipe.situation} />
            </div>
          </section>
        ) : null}

        {recipe.code ? (
          <section aria-label="AI한테 시킨 말 (프롬프트)">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <Sub className="text-[11px] font-semibold uppercase tracking-wide text-brand-700">
                AI한테 시킨 말 (프롬프트)
              </Sub>
              <CopyButton
                text={promptText}
                label="복사"
                copiedLabel="복사됨"
                className="rounded-md border border-brand-200 bg-white px-2 py-0.5 text-[11px] font-medium text-brand-700 hover:bg-brand-50"
              />
            </div>
            <div className="mt-1.5 rounded-lg border border-ink-100 bg-ink-50/60 px-3.5 py-2.5">
              <Markdown text={recipe.code} />
            </div>
          </section>
        ) : null}

        {recipe.reference ? (
          <details className="rounded-lg border border-ink-100 bg-white px-3.5 py-2.5">
            <summary className="cursor-pointer text-[13px] font-semibold text-ink-700">
              참고 코드 / 설정 보기 (선택)
            </summary>
            <div className="mt-2">
              <div className="mb-1 flex justify-end">
                <CopyButton
                  text={toPlainCopy(recipe.reference)}
                  label="참고 코드 복사"
                  copiedLabel="복사됨"
                  className="rounded-md border border-ink-200 bg-white px-2 py-0.5 text-[11px] font-medium text-ink-600 hover:bg-ink-50"
                />
              </div>
              <Markdown text={recipe.reference} />
            </div>
          </details>
        ) : null}

        {recipe.result ? (
          <section aria-label="실제로 써본 결과">
            <Sub className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
              실제로 써본 결과 · 적용 후 어떻게 달라졌나요?
            </Sub>
            <div className="mt-1">
              <Markdown text={recipe.result} />
            </div>
          </section>
        ) : null}
      </div>
    </article>
  );
}
