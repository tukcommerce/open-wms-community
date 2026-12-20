import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { Markdown } from "@/components/Markdown";
import { SuccessButton } from "@/components/SuccessButton";
import { clampStage, lockNotice, stageAccessLabel, stageDef } from "@/lib/stages";
import type { Recipe, StageAccess } from "@/lib/types";

/** 마크다운 코드 펜스(```)를 걷어내고 복사하기 좋은 평문으로 */
function toPlainCopy(md: string): string {
  return md
    .replace(/```[a-zA-Z0-9_+-]*\n?/g, "")
    .replace(/```/g, "")
    .trim();
}

/**
 * 따라하기(성공 비법) 카드 — 초등학생도 한눈에 읽게 세 가지를 크게 보여 줍니다:
 *   ① 언제 쓰나요?  ② AI한테 시킬 말(복사)  ③ 이렇게 달라져요
 * 1단계 비법은 누구나 무료 공개. 2~8단계는 미해금 사용자에게도
 * 제목·단계 배지·언제 쓰나요?·이렇게 달라져요까지는 SSR 로 공개(AEO/GEO)하고,
 * 핵심인 'AI한테 그대로 시킬 말'과 '참고 코드/설정'만 잠급니다.
 */
export function RecipeCard({
  recipe,
  headingLevel = 3,
  className = "",
  stage = 1,
  access,
  locked = false,
  lockMessage,
  success,
  loggedIn = false,
  loginHref = "/login?next=%2Frecipes",
  showSuccess = true,
}: {
  recipe: Recipe;
  headingLevel?: 2 | 3;
  className?: string;
  stage?: number;
  access?: StageAccess;
  locked?: boolean;
  lockMessage?: string;
  success?: {
    targetKey: string;
    messageId?: string | null;
    count: number;
    done: boolean;
  };
  loggedIn?: boolean;
  loginHref?: string;
  showSuccess?: boolean;
}) {
  const H = headingLevel === 2 ? "h2" : "h3";
  const Sub = headingLevel === 2 ? "h3" : "h4";
  const tags = recipe.tags ?? [];
  const mainText = recipe.code || "";
  const promptText = mainText ? toPlainCopy(mainText) : "";
  const summaryExtra = recipe.summary && recipe.summary !== recipe.code ? recipe.summary : "";
  const hasMore = Boolean(tags.length || summaryExtra || recipe.reference);
  const def = stageDef(stage);
  const accessType = access ?? def.access;
  const stageText = `${clampStage(stage)}단계 · ${stageAccessLabel(accessType)}`;
  const notice = lockMessage ?? lockNotice(stage, accessType);

  return (
    <article
      className={`overflow-hidden rounded-2xl border ${
        locked ? "border-ink-200 bg-white" : "border-brand-100 bg-white"
      } shadow-card ${className}`}
      aria-label={`따라하기 카드: ${recipe.title || recipe.summary || "따라하기"}`}
      data-kind="recipe"
      data-stage={clampStage(stage)}
      data-locked={locked ? "true" : "false"}
    >
      <header
        className={`border-b px-4 py-3.5 ${
          locked
            ? "border-ink-100 bg-gradient-to-r from-ink-50 to-white"
            : "border-brand-100 bg-gradient-to-r from-brand-50 to-white"
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`chip ${locked ? "bg-ink-200 text-ink-700" : "bg-brand-600 text-white"}`}>💡 따라하기</span>
          <span
            className={`chip ring-1 ring-inset ${
              accessType === "free"
                ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                : "bg-white text-ink-600 ring-ink-200"
            }`}
          >
            {stageText}
          </span>
          {locked ? <span className="chip bg-amber-100 text-amber-800">🔒 잠김</span> : null}
        </div>
        {recipe.title ? (
          <H className={`mt-2 text-lg font-extrabold leading-snug ${locked ? "text-ink-900" : "text-ink-900"}`}>
            {recipe.title}
          </H>
        ) : null}
      </header>

      <div className="space-y-5 px-4 py-5">
        {/* ① 언제 쓰나요? — 잠긴 카드에서도 공개 (검색·AI 크롤러 인용용) */}
        {recipe.situation ? (
          <section aria-label="언제 쓰나요?">
            <Sub className="text-sm font-extrabold text-ink-700">① 언제 쓰나요?</Sub>
            <div className="mt-1.5 text-[15px] leading-7 text-ink-800">
              <Markdown text={recipe.situation} />
            </div>
          </section>
        ) : null}

        {/* ② AI한테 그대로 시킬 말 — 잠긴 카드에서는 이 영역만 잠금 */}
        {locked ? (
          <section aria-label="AI한테 그대로 시킬 말 (잠김)">
            <Sub className="text-sm font-extrabold text-ink-700">② AI한테 그대로 시킬 말</Sub>
            <div className="mt-2 rounded-xl border-2 border-dashed border-amber-300 bg-amber-50/70 px-4 py-5 text-center">
              <p className="text-[15px] font-extrabold text-amber-900">{notice}</p>
              <p className="mt-1.5 text-[13px] leading-6 text-amber-800/80">
                그룹스터디·컨설팅으로 이 단계가 열리면 <strong>AI한테 그대로 시킬 말</strong>과 <strong>참고 설정</strong>을
                바로 복사할 수 있어요.
              </p>
              <span
                className="mt-3 inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-ink-200 px-4 py-3.5 text-[15px] font-extrabold text-ink-500"
                aria-disabled="true"
              >
                🔒 {clampStage(stage)}단계 해금 시 열립니다
              </span>
              <Link
                href="/recipes#stage-guide"
                className="mt-2 inline-block text-[13px] font-bold text-brand-700 underline underline-offset-2 hover:text-brand-800"
              >
                그룹스터디·컨설팅 안내 보기 →
              </Link>
            </div>
          </section>
        ) : mainText ? (
          <section aria-label="AI한테 그대로 시킬 말">
            <Sub className="text-sm font-extrabold text-ink-700">② AI한테 그대로 시킬 말</Sub>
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

        {/* ③ 적용하면 이렇게 달라져요 — 잠긴 카드에서도 공개 */}
        {recipe.result ? (
          <section aria-label="적용하면 이렇게 달라져요">
            <Sub className="text-sm font-extrabold text-ink-700">③ 적용하면 이렇게 달라져요</Sub>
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
              {recipe.reference ? (
                <section aria-label="참고 코드 또는 설정">
                  <div className="flex items-center justify-between gap-1.5">
                    <Sub className="text-xs font-semibold text-ink-500">참고 (개발자용)</Sub>
                    {locked ? (
                      <span className="rounded-md border border-ink-200 bg-white px-2 py-0.5 text-[11px] font-medium text-ink-400">
                        🔒 {clampStage(stage)}단계 해금 시 열림
                      </span>
                    ) : (
                      <CopyButton
                        text={toPlainCopy(recipe.reference)}
                        label="참고 코드 복사"
                        copiedLabel="복사됨"
                        className="rounded-md border border-ink-200 bg-white px-2 py-0.5 text-[11px] font-medium text-ink-600 hover:bg-ink-50"
                      />
                    )}
                  </div>
                  {locked ? (
                    <p className="mt-1 text-xs text-ink-400">이 설정은 해당 단계가 해금되면 볼 수 있어요.</p>
                  ) : (
                    <div className="mt-1">
                      <Markdown text={recipe.reference} />
                    </div>
                  )}
                </section>
              ) : null}
            </div>
          </details>
        ) : null}

        {/* 🙌 나도 따라 해서 성공했어요! (해금된 카드에만) */}
        {!locked && showSuccess && success ? (
          <SuccessButton
            targetKey={success.targetKey}
            messageId={success.messageId}
            initialCount={success.count}
            initialDone={success.done}
            loggedIn={loggedIn}
            loginHref={loginHref}
          />
        ) : null}
      </div>
    </article>
  );
}
