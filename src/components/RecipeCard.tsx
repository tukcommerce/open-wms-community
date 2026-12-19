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
 * 따라하기(성공 비법) 카드 — 초등학생도 한눈에 읽게 딱 세 가지를 크게 보여 줍니다:
 *   1) 🗣️ AI한테 시킨 말   2) 📋 이 말 그대로 복사하기 버튼   3) 🎉 해보니 어땠나요?
 * 나머지(태그·한 줄 요약·상황·참고 코드)는 '더 보기' 안에 접어 두되 HTML 에는 그대로 남겨 AEO 를 유지합니다.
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
  const mainText = recipe.code || recipe.summary || "";
  const promptText = mainText ? toPlainCopy(mainText) : "";
  const summaryExtra = recipe.summary && recipe.code && recipe.summary !== recipe.code ? recipe.summary : "";
  const hasMore = Boolean(tags.length || summaryExtra || recipe.situation || recipe.reference);

  return (
    <article
      className={`overflow-hidden rounded-2xl border border-brand-100 bg-white shadow-card ${className}`}
      aria-label={`따라하기 카드: ${recipe.title || recipe.summary || "따라하기"}`}
      data-kind="recipe"
    >
      <header className="border-b border-brand-100 bg-gradient-to-r from-brand-50 to-white px-4 py-3.5">
        <span className="chip bg-brand-600 text-white">💡 따라하기</span>
        {recipe.title ? <H className="mt-2 text-lg font-extrabold leading-snug text-ink-900">{recipe.title}</H> : null}
      </header>

      <div className="space-y-5 px-4 py-5">
        {mainText ? (
          <section aria-label="AI한테 시킨 말">
            <Sub className="text-sm font-extrabold text-ink-700">🗣️ AI한테 시킨 말</Sub>
            <div className="mt-2 rounded-xl border-2 border-brand-200 bg-brand-50/60 px-4 py-3.5 text-[16px] font-medium leading-7 text-ink-900">
              <Markdown text={mainText} />
            </div>
            <CopyButton
              text={promptText}
              prefix="📋"
              label="이 말 그대로 복사하기"
              copiedLabel="복사 완료! AI 채팅창에 붙여넣으세요"
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3.5 text-[15px] font-extrabold text-white shadow-card transition-colors hover:bg-brand-700"
            />
          </section>
        ) : null}

        {recipe.result ? (
          <section aria-label="해보니 어땠나요?">
            <Sub className="text-sm font-extrabold text-ink-700">🎉 해보니 어땠나요?</Sub>
            <div className="mt-1.5 text-[16px] font-medium leading-7 text-ink-900">
              <Markdown text={recipe.result} />
            </div>
          </section>
        ) : null}

        {hasMore ? (
          <details className="rounded-lg border border-ink-100 bg-ink-50/40 px-3 py-2">
            <summary className="cursor-pointer text-xs font-medium text-ink-500">더 보기 (선택)</summary>
            <div className="mt-3 space-y-3 text-sm">
              {tags.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => (
                    <span key={tag} className="chip bg-white text-ink-600 ring-1 ring-inset ring-ink-200">
                      #{tag}
                    </span>
                  ))}
                </div>
              ) : null}
              {summaryExtra ? (
                <section aria-label="한 줄 요약">
                  <Sub className="text-xs font-semibold text-ink-500">한 줄 요약</Sub>
                  <div className="mt-1">
                    <Markdown text={summaryExtra} />
                  </div>
                </section>
              ) : null}
              {recipe.situation ? (
                <section aria-label="어떤 상황이었나요?">
                  <Sub className="text-xs font-semibold text-ink-500">어떤 상황이었나요?</Sub>
                  <div className="mt-1">
                    <Markdown text={recipe.situation} />
                  </div>
                </section>
              ) : null}
              {recipe.reference ? (
                <section aria-label="참고 코드 또는 설정">
                  <div className="flex items-center justify-between gap-1.5">
                    <Sub className="text-xs font-semibold text-ink-500">참고 (개발자용)</Sub>
                    <CopyButton
                      text={toPlainCopy(recipe.reference)}
                      label="참고 코드 복사"
                      copiedLabel="복사됨"
                      className="rounded-md border border-ink-200 bg-white px-2 py-0.5 text-[11px] font-medium text-ink-600 hover:bg-ink-50"
                    />
                  </div>
                  <div className="mt-1">
                    <Markdown text={recipe.reference} />
                  </div>
                </section>
              ) : null}
            </div>
          </details>
        ) : null}
      </div>
    </article>
  );
}
