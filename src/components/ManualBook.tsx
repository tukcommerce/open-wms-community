import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { PrintButton } from "@/components/PrintButton";
import { STAGES, stageAccessLabel } from "@/lib/stages";
import {
  CHAPTER1_CARDS,
  CHAPTER1_SUMMARY,
  CHAPTER1_WHO,
  MANUAL_CHAPTERS,
  MANUAL_HELP_AI_PROMPT,
  MANUAL_HELP_AI_STEP_TITLE,
  MANUAL_HELP_AI_STEPS,
  MANUAL_HELP_INTRO,
  MANUAL_HELP_ROOM_STEPS,
  MANUAL_HELP_ROOM_TEMPLATE,
  MANUAL_HELP_ROOM_TIP,
  MANUAL_HELP_ROOM_TITLE,
  MANUAL_STEPS,
  MANUAL_SUBTITLE,
  MANUAL_TITLE,
  RECIPES_PATH,
} from "@/lib/manual";

const COPY_BTN_CLASS =
  "mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3.5 text-[15px] font-extrabold text-white shadow-card transition-colors hover:bg-brand-700 print:hidden";

export function ManualBook({ showBreadcrumb = false }: { showBreadcrumb?: boolean }) {
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 print:max-w-none print:px-0 print:py-0">
      {/* ── 머리말 ───────────────────────────────────────────────── */}
      {showBreadcrumb ? (
        <nav aria-label="breadcrumb" className="text-xs text-ink-500 print:hidden">
          <Link href="/" className="hover:text-ink-800">
            홈
          </Link>
          <span className="mx-1.5">/</span>
          <span className="text-ink-700">매뉴얼 북</span>
        </nav>
      ) : null}

      <header className="mt-4 text-center">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-[13px] font-bold text-brand-700">
          📖 매뉴얼 북 · {MANUAL_SUBTITLE}
        </p>
        <h1 className="mt-4 text-[32px] font-extrabold leading-[1.2] tracking-tight text-ink-950 sm:text-[44px]">
          {MANUAL_TITLE}
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-[16px] leading-8 text-ink-600 sm:text-lg">
          <strong className="font-bold text-ink-900">1단계 무료(주문 수집 + CS 자동화 + 무료 창고 프로그램)</strong>로 시작해서, 내 AI
          비서한테 <strong className="font-bold text-ink-900">말로 시켜서</strong> 고쳐 쓰고, 8단계(광고 자동화)까지 차근차근
          성장하는 방법을 처음부터 끝까지 담았어요. 코딩은 몰라도 괜찮아요 — 그대로 복사해서 쓰기만 하면 돼요.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[13px] font-semibold text-ink-600">
          <span className="chip bg-white px-3 py-1 text-ink-700 ring-1 ring-inset ring-ink-200">📚 3장</span>
          <Link
            href={RECIPES_PATH}
            className="chip bg-brand-50 px-3 py-1 text-brand-700 ring-1 ring-inset ring-brand-200 hover:bg-brand-100"
          >
            💡 1~8단계 성공 비법은 따라하기 모음에서
          </Link>
          <span className="chip bg-white px-3 py-1 text-ink-700 ring-1 ring-inset ring-ink-200">⏱️ 약 10분</span>
          <span className="chip bg-emerald-50 px-3 py-1 text-emerald-700 ring-1 ring-inset ring-emerald-200">🆓 1단계 누구나 무료</span>
          <span className="chip bg-white px-3 py-1 text-ink-700 ring-1 ring-inset ring-ink-200">🚀 1~8단계 성장</span>
        </div>

        <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row print:hidden">
          <PrintButton className="inline-flex w-full items-center justify-center rounded-xl border-2 border-brand-300 bg-white px-5 py-3 text-[15px] font-extrabold text-brand-700 shadow-card transition-colors hover:bg-brand-50 sm:w-auto" />
        </div>
      </header>

      {/* ── 목차 ─────────────────────────────────────────────────── */}
      <nav id="toc" aria-labelledby="toc-heading" className="mt-10 scroll-mt-24 rounded-2xl border border-ink-100 bg-ink-50/60 p-5 sm:p-6 print:border-brand-100 print:bg-white">
        <h2 id="toc-heading" className="text-lg font-extrabold text-ink-950">
          📑 목차
        </h2>
        <ol className="mt-4 space-y-2.5">
          {MANUAL_CHAPTERS.map((c) => (
            <li key={c.id}>
              <a href={`#${c.id}`} className="group flex items-baseline gap-3 rounded-lg px-2 py-1.5 hover:bg-white">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-extrabold text-white">
                  {c.number}
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold leading-6 text-ink-900 group-hover:text-brand-700">
                    {c.number}장. {c.title}
                  </span>
                  <span className="block text-xs text-ink-500">{c.short}</span>
                </span>
              </a>
            </li>
          ))}
          <li>
            <a href="#stage-roadmap" className="group flex items-baseline gap-3 rounded-lg px-2 py-1.5 hover:bg-white">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-extrabold text-emerald-700">
                🚀
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-bold leading-6 text-ink-900 group-hover:text-emerald-700">
                  1단계 무료 → 8단계 성장 로드맵
                </span>
                <span className="block text-xs text-ink-500">단계가 곧 내 배지이자 비법·기능 해금 단계</span>
              </span>
            </a>
          </li>
          <li>
            <Link href={RECIPES_PATH} className="group flex items-baseline gap-3 rounded-lg px-2 py-1.5 hover:bg-white">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-extrabold text-brand-700">
                💡
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-bold leading-6 text-brand-700 group-hover:text-brand-800">
                  따라하기 모음 — 1~8단계 성공 비법(레시피)
                </span>
                <span className="block text-xs text-ink-500">(/recipes)에서 1단계 무료 비법 바로 복사하기</span>
              </span>
            </Link>
          </li>
        </ol>
        <div className="mt-4 border-t border-ink-100 pt-3 print:hidden">
          <p className="text-xs leading-5 text-ink-500">
            이 페이지는 그대로 인쇄하거나 PDF로 저장할 수 있어요. 위의{" "}
            <strong className="font-semibold text-ink-700">🖨️ 인쇄 / PDF로 저장</strong> 버튼을 누르면 깔끔하게 뽑혀요.
          </p>
        </div>
      </nav>

      {/* ── 1장 ──────────────────────────────────────────────────── */}
      <section id="chapter-1" aria-labelledby="chapter-1-heading" className="mt-14 scroll-mt-24 print:mt-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-lg font-extrabold text-white">
            1
          </span>
          <div>
            <p className="text-xs font-bold tracking-wide text-brand-700">1장</p>
            <h2 id="chapter-1-heading" className="text-2xl font-extrabold tracking-tight text-ink-950 sm:text-[28px]">
              이 모임은 뭐 하는 곳인가요?
            </h2>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border-2 border-brand-200 bg-gradient-to-b from-brand-50 to-white px-5 py-7 text-center sm:px-8">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-brand-600">한 장 요약</p>
          <p className="mx-auto mt-3 max-w-2xl text-[19px] font-extrabold leading-9 text-ink-950 sm:text-[22px] sm:leading-10">
            {CHAPTER1_SUMMARY}
          </p>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CHAPTER1_CARDS.map((c) => (
            <div key={c.title} className="break-inside-avoid rounded-2xl border border-ink-100 bg-white p-5 shadow-card print:shadow-none">
              <span className="text-3xl" aria-hidden="true">
                {c.emoji}
              </span>
              <h3 className="mt-2 text-[17px] font-extrabold text-ink-950">{c.title}</h3>
              <p className="mt-1.5 text-[15px] leading-7 text-ink-600">{c.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-2xl border border-ink-100 bg-white p-5">
          <h3 className="text-[15px] font-extrabold text-ink-900">👋 이런 분께 딱이에요</h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-3">
            {CHAPTER1_WHO.map((w) => (
              <li key={w} className="flex items-start gap-2 text-[14px] leading-6 text-ink-700">
                <span className="mt-0.5 text-brand-600" aria-hidden="true">
                  ✔
                </span>
                <span>{w}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* ── 1~8단계 성장 로드맵 ─────────────────────────────────── */}
        <section
          id="stage-roadmap"
          aria-labelledby="stage-roadmap-heading"
          className="mt-6 scroll-mt-24 rounded-2xl border-2 border-brand-200 bg-brand-50/40 p-5 sm:p-6 print:border-brand-100 print:bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="stage-roadmap-heading" className="text-lg font-extrabold text-ink-950">
              🚀 1단계 무료로 시작해서 8단계까지 자라요
            </h3>
            <span className="chip bg-emerald-100 text-emerald-700">1단계 누구나 무료</span>
          </div>
          <p className="mt-1.5 text-[14px] leading-6 text-ink-600">
            1~8단계가 곧 내 배지이고, 비법과 기능이 열리는 단계예요. 1단계는 누구나 무료로 열려 있고, 2~8단계는
            그룹스터디와 컨설팅으로 하나씩 열려요.
          </p>
          <ol className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {STAGES.map((s) => (
              <li
                key={s.stage}
                className={`flex items-start gap-2.5 rounded-xl border bg-white px-3.5 py-3 ${
                  s.stage === 1 ? "border-emerald-300" : "border-ink-100"
                }`}
              >
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white ${
                    s.stage === 1 ? "bg-emerald-600" : s.stage <= 5 ? "bg-brand-600" : "bg-ink-500"
                  }`}
                >
                  {s.stage}
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] font-extrabold text-ink-950">
                    <span aria-hidden="true" className="mr-1">
                      {s.emoji}
                    </span>
                    {s.name}
                    <span className="ml-1.5 text-[11px] font-bold text-ink-500">{stageAccessLabel(s.access)}</span>
                  </p>
                  <p className="mt-0.5 text-[13px] leading-5 text-ink-600">{s.featureLine}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex flex-wrap gap-2 print:hidden">
            <Link href={`${RECIPES_PATH}?stage=1`} className="btn-primary !text-[13px]">
              🆓 1단계 무료 비법 바로 보기
            </Link>
            <Link href={RECIPES_PATH} className="btn-secondary !text-[13px]">
              1~8단계 전체 비법 보기
            </Link>
          </div>
        </section>
      </section>

      {/* ── 2장 ──────────────────────────────────────────────────── */}
      <section id="chapter-2" aria-labelledby="chapter-2-heading" className="mt-16 scroll-mt-24 print:mt-10">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-lg font-extrabold text-white">
            2
          </span>
          <div>
            <p className="text-xs font-bold tracking-wide text-brand-700">2장</p>
            <h2 id="chapter-2-heading" className="text-2xl font-extrabold tracking-tight text-ink-950 sm:text-[28px]">
              처음 시작하기 — 딱 3단계만 따라 하세요
            </h2>
          </div>
        </div>

        <ol className="mt-6 space-y-5">
          {MANUAL_STEPS.map((s) => (
            <li
              key={s.number}
              id={`step-${s.number}`}
              className="scroll-mt-24 break-inside-avoid rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6 print:shadow-none"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-base font-extrabold text-white">
                  {s.number}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-brand-700">{s.number}단계</p>
                  <h3 className="mt-0.5 text-xl font-extrabold leading-snug text-ink-950">
                    <span aria-hidden="true" className="mr-1.5">
                      {s.emoji}
                    </span>
                    {s.title}
                  </h3>
                </div>
              </div>

              <p className="mt-3 text-[15px] leading-7 text-ink-700">{s.lead}</p>

              {s.prompt ? (
                <section aria-label={s.promptLabel ?? "AI한테 그대로 시킬 말"} className="mt-4">
                  <h4 className="text-sm font-extrabold text-ink-700">🗣️ {s.promptLabel ?? "AI한테 그대로 시킬 말"}</h4>
                  <div className="mt-2 rounded-xl border-2 border-brand-200 bg-brand-50/70 px-4 py-3.5 text-[16px] font-semibold leading-7 text-ink-900">
                    {s.prompt}
                  </div>
                  <CopyButton
                    text={s.prompt}
                    prefix="📋"
                    label="이 말 그대로 복사하기"
                    copiedLabel="복사 완료! AI 채팅창에 붙여넣으세요"
                    className={COPY_BTN_CLASS}
                  />
                  {s.promptNote ? <p className="mt-2 text-[13px] leading-6 text-ink-500">{s.promptNote}</p> : null}
                </section>
              ) : null}

              {s.actions ? (
                <ol className="mt-4 space-y-2.5">
                  {s.actions.map((a, i) => (
                    <li key={a.title} className="flex items-start gap-2.5 text-[15px] leading-7 text-ink-800">
                      <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-100 text-[11px] font-extrabold text-ink-700">
                        {i + 1}
                      </span>
                      <span>{a.title}</span>
                    </li>
                  ))}
                </ol>
              ) : null}

              {s.tip ? (
                <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-[13px] leading-6 text-amber-900 ring-1 ring-inset ring-amber-200">
                  <strong className="font-extrabold">💡 꿀팁</strong> {s.tip}
                </p>
              ) : null}

              {s.extraTip ? (
                <div className="mt-3 rounded-xl bg-sky-50 px-4 py-3 text-[13px] leading-6 text-sky-900 ring-1 ring-inset ring-sky-200">
                  <p className="text-[14px] font-extrabold text-sky-950">💡 {s.extraTip.title}</p>
                  <p className="mt-1">{s.extraTip.body}</p>
                  {s.extraTip.copy ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <code className="rounded-md bg-white px-2 py-1 font-mono text-[13px] font-bold text-sky-800 ring-1 ring-inset ring-sky-200">
                        {s.extraTip.copy.text}
                      </code>
                      <CopyButton
                        text={s.extraTip.copy.text}
                        prefix="📋"
                        label={s.extraTip.copy.label}
                        copiedLabel="복사 완료!"
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-white px-2.5 py-1 text-[12px] font-bold text-sky-700 transition-colors hover:bg-sky-100 print:hidden"
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}

              {s.link ? (
                <div className="mt-4 rounded-xl border-2 border-brand-300 bg-brand-50 px-4 py-4 text-center print:border-ink-200 print:bg-white">
                  {s.link.external ? (
                    <a
                      href={s.link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3.5 text-[16px] font-extrabold text-white shadow-card transition-colors hover:bg-brand-700 sm:w-auto sm:px-6 print:hidden"
                    >
                      {s.link.label}{" "}
                      <span aria-hidden="true">↗</span>
                    </a>
                  ) : (
                    <Link
                      href={s.link.href}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3.5 text-[16px] font-extrabold text-white shadow-card transition-colors hover:bg-brand-700 sm:w-auto sm:px-6 print:hidden"
                    >
                      {s.link.label}
                    </Link>
                  )}
                  {s.link.urlText ? (
                    <p className="mt-2 break-all font-mono text-[13px] font-bold text-brand-800">
                      {s.link.urlText}
                    </p>
                  ) : null}
                  {s.link.desc ? <p className="mt-2 text-[13px] leading-6 text-brand-900/80">{s.link.desc}</p> : null}
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      </section>

      {/* ── 3장 ──────────────────────────────────────────────────── */}
      <section id="chapter-3" aria-labelledby="chapter-3-heading" className="mt-16 scroll-mt-24 print:mt-10">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-lg font-extrabold text-white">
            3
          </span>
          <div>
            <p className="text-xs font-bold tracking-wide text-brand-700">3장</p>
            <h2 id="chapter-3-heading" className="text-2xl font-extrabold tracking-tight text-ink-950 sm:text-[28px]">
              막혔을 때 해결하는 법 (#도와주세요)
            </h2>
          </div>
        </div>

        <p className="mt-4 text-[15px] leading-7 text-ink-600">{MANUAL_HELP_INTRO}</p>

        <div className="mt-6 space-y-5">
          <div className="break-inside-avoid rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6 print:shadow-none">
            <h3 className="text-lg font-extrabold text-ink-950">
              <span aria-hidden="true" className="mr-1.5">
                🩹
              </span>
              A. {MANUAL_HELP_AI_STEP_TITLE}
            </h3>
            <ol className="mt-3 space-y-2.5">
              {MANUAL_HELP_AI_STEPS.map((t, i) => (
                <li key={t} className="flex items-start gap-2.5 text-[15px] leading-7 text-ink-800">
                  <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-100 text-[11px] font-extrabold text-ink-700">
                    {i + 1}
                  </span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
            <section aria-label="AI한테 그대로 시킬 말" className="mt-4">
              <h4 className="text-sm font-extrabold text-ink-700">🗣️ AI한테 그대로 시킬 말</h4>
              <div className="mt-2 rounded-xl border-2 border-brand-200 bg-brand-50/70 px-4 py-3.5 text-[16px] font-semibold leading-7 text-ink-900">
                “{MANUAL_HELP_AI_PROMPT}”
              </div>
              <CopyButton
                text={MANUAL_HELP_AI_PROMPT}
                prefix="📋"
                label="이 말 그대로 복사하기"
                copiedLabel="복사 완료! AI 채팅창에 붙여넣으세요"
                className={COPY_BTN_CLASS}
              />
            </section>
          </div>

          <div className="break-inside-avoid rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6 print:shadow-none">
            <h3 className="text-lg font-extrabold text-ink-950">
              <span aria-hidden="true" className="mr-1.5">
                🙋
              </span>
              B. {MANUAL_HELP_ROOM_TITLE}
            </h3>
            <ol className="mt-3 space-y-2.5">
              {MANUAL_HELP_ROOM_STEPS.map((t, i) => (
                <li key={t} className="flex items-start gap-2.5 text-[15px] leading-7 text-ink-800">
                  <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-100 text-[11px] font-extrabold text-ink-700">
                    {i + 1}
                  </span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>

            <section aria-label="질문 글 예시" className="mt-4">
              <h4 className="text-sm font-extrabold text-ink-700">✍️ 질문 글 예시 (그대로 복사해서 빈칸만 채워요)</h4>
              <pre className="mt-2 whitespace-pre-wrap rounded-xl border-2 border-ink-200 bg-ink-50 px-4 py-3.5 font-sans text-[15px] font-medium leading-7 text-ink-900">
                {MANUAL_HELP_ROOM_TEMPLATE}
              </pre>
              <CopyButton
                text={MANUAL_HELP_ROOM_TEMPLATE}
                prefix="📋"
                label="질문 글 예시 복사하기"
                copiedLabel="복사 완료! #도와주세요 방에 붙여넣으세요"
                className={COPY_BTN_CLASS}
              />
            </section>

            <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-[13px] leading-6 text-amber-900 ring-1 ring-inset ring-amber-200">
              <strong className="font-extrabold">💡 꿀팁</strong> {MANUAL_HELP_ROOM_TIP}
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
