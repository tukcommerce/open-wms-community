import { Markdown } from "@/components/Markdown";
import type { Recipe } from "@/lib/types";

/**
 * 구조화 레시피 카드 — AEO/GEO 기준에 맞춰
 * 핵심 요약(한 줄 답) → 문제/상황 → 프롬프트·코드 → 검증된 실행 결과 순서의
 * 시맨틱 HTML(<article>, <section>, <h2>/<h3>, <pre><code>)로 렌더합니다.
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
      </header>

      <div className="space-y-4 px-4 py-4">
        {recipe.summary ? (
          <section aria-label="핵심 요약" className="rounded-lg border border-brand-200 bg-brand-50/70 px-3.5 py-3">
            <Sub className="text-[11px] font-semibold uppercase tracking-wide text-brand-700">한 줄 요약</Sub>
            <p className="mt-1 text-[15px] font-medium leading-7 text-ink-900">{recipe.summary}</p>
          </section>
        ) : null}

        {recipe.situation ? (
          <section aria-label="문제와 상황">
            <Sub className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">문제 / 상황</Sub>
            <div className="mt-1">
              <Markdown text={recipe.situation} />
            </div>
          </section>
        ) : null}

        {recipe.code ? (
          <section aria-label="프롬프트와 코드">
            <Sub className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">프롬프트 · 코드</Sub>
            <div className="mt-1">
              <Markdown text={recipe.code} />
            </div>
          </section>
        ) : null}

        {recipe.result ? (
          <section aria-label="검증된 실행 결과">
            <Sub className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">검증된 실행 결과</Sub>
            <div className="mt-1">
              <Markdown text={recipe.result} />
            </div>
          </section>
        ) : null}
      </div>
    </article>
  );
}
