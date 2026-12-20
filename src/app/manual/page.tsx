import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { manualJsonLd } from "@/lib/jsonld";
import {
  CHAPTER1_CARDS,
  CHAPTER1_SUMMARY,
  CHAPTER1_WHO,
  MANUAL_CHAPTERS,
  MANUAL_CLOSING,
  MANUAL_DESCRIPTION,
  MANUAL_HELP_AI_PROMPT,
  MANUAL_HELP_AI_STEP_TITLE,
  MANUAL_HELP_AI_STEPS,
  MANUAL_HELP_INTRO,
  MANUAL_HELP_ROOM_STEPS,
  MANUAL_HELP_ROOM_TEMPLATE,
  MANUAL_HELP_ROOM_TIP,
  MANUAL_HELP_ROOM_TITLE,
  MANUAL_RECIPES,
  MANUAL_RECIPE_INTRO,
  MANUAL_STEPS,
  MANUAL_SUBTITLE,
  MANUAL_TITLE,
  MANUAL_URL_PATH,
} from "@/lib/manual";
import { COMMUNITY_NAME, SITE_URL } from "@/lib/site";
import { PrintButton } from "./PrintButton";

export const dynamic = "force-dynamic";

const PAGE_TITLE = `${MANUAL_TITLE} — ${MANUAL_SUBTITLE}`;
const PAGE_DESCRIPTION = `${MANUAL_DESCRIPTION} 공짜 창고 프로그램 받기 → 내 AI 비서 데려오기 → 성공 비법(레시피) 7선 복사해서 붙이기 → 막히면 #도와주세요.`;

export function generateMetadata(): Metadata {
  const url = `${SITE_URL}${MANUAL_URL_PATH}`;
  return {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    keywords: [
      "창고 프로그램",
      "무료 창고 프로그램",
      "오픈소스 WMS",
      "AI 비서",
      "매뉴얼 북",
      "성공 비법",
      "레시피",
      "재고 관리",
      "송장 자동화",
      "유통기한 관리",
      "입고 검수",
      "택배비 계산",
      "1인 셀러",
      "쇼핑몰 셀러",
      "물류 자동화",
    ],
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      locale: "ko_KR",
      url,
      siteName: COMMUNITY_NAME,
      title: `${PAGE_TITLE} · ${COMMUNITY_NAME}`,
      description: PAGE_DESCRIPTION,
    },
    twitter: {
      card: "summary",
      title: `${PAGE_TITLE} · ${COMMUNITY_NAME}`,
      description: PAGE_DESCRIPTION,
    },
  };
}

const COPY_BTN_CLASS =
  "mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3.5 text-[15px] font-extrabold text-white shadow-card transition-colors hover:bg-brand-700 print:hidden";

export default function ManualPage() {
  return (
    <>
      <JsonLd data={manualJsonLd()} />
      <SiteHeader />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 print:max-w-none print:px-0 print:py-0">
        {/* ── 머리말 ───────────────────────────────────────────────── */}
        <nav aria-label="breadcrumb" className="text-xs text-ink-500 print:hidden">
          <Link href="/" className="hover:text-ink-800">
            홈
          </Link>
          <span className="mx-1.5">/</span>
          <span className="text-ink-700">매뉴얼 북</span>
        </nav>

        <header className="mt-4 text-center">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-[13px] font-bold text-brand-700">
            📖 매뉴얼 북 · {MANUAL_SUBTITLE}
          </p>
          <h1 className="mt-4 text-[32px] font-extrabold leading-[1.2] tracking-tight text-ink-950 sm:text-[44px]">
            레시피 포함 매뉴얼 북
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[16px] leading-8 text-ink-600 sm:text-lg">
            공짜 창고 프로그램을 내 가게에 맞게, 내 AI 비서한테 <strong className="font-bold text-ink-900">말로 시켜서</strong>{" "}
            고쳐 쓰는 방법을 처음부터 끝까지 담았어요. 코딩은 몰라도 괜찮아요 — 그대로 복사해서 쓰기만 하면 돼요.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[13px] font-semibold text-ink-600">
            <span className="chip bg-white px-3 py-1 text-ink-700 ring-1 ring-inset ring-ink-200">📚 4장</span>
            <span className="chip bg-white px-3 py-1 text-ink-700 ring-1 ring-inset ring-ink-200">💡 성공 비법 7선</span>
            <span className="chip bg-white px-3 py-1 text-ink-700 ring-1 ring-inset ring-ink-200">⏱️ 약 10분</span>
            <span className="chip bg-white px-3 py-1 text-ink-700 ring-1 ring-inset ring-ink-200">🆓 공짜로 시작</span>
          </div>

          <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row print:hidden">
            <PrintButton className="inline-flex w-full items-center justify-center rounded-xl border-2 border-brand-300 bg-white px-5 py-3 text-[15px] font-extrabold text-brand-700 shadow-card transition-colors hover:bg-brand-50 sm:w-auto" />
            <Link
              href="#chapter-1"
              className="inline-flex w-full items-center justify-center rounded-xl bg-brand-600 px-5 py-3 text-[15px] font-extrabold text-white shadow-card transition-colors hover:bg-brand-700 sm:w-auto"
            >
              ⬇️ 1장부터 차근차근 읽기
            </Link>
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
          </ol>
          <div className="mt-4 border-t border-ink-100 pt-3 print:hidden">
            <p className="text-xs leading-5 text-ink-500">
              이 페이지는 그대로 인쇄하거나 PDF로 저장할 수 있어요. 오른쪽 위{" "}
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

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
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
              </li>
            ))}
          </ol>
        </section>

        {/* ── 3장 ──────────────────────────────────────────────────── */}
        <section id="chapter-3" aria-labelledby="chapter-3-heading" className="mt-16 scroll-mt-24 print:mt-10 print:break-before-page">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-lg font-extrabold text-white">
              3
            </span>
            <div>
              <p className="text-xs font-bold tracking-wide text-brand-700">3장</p>
              <h2 id="chapter-3-heading" className="text-2xl font-extrabold tracking-tight text-ink-950 sm:text-[28px]">
                바로 복사해서 써먹는 실전 성공 비법(레시피) 7선
              </h2>
            </div>
          </div>

          <p className="mt-4 text-[15px] leading-7 text-ink-600">{MANUAL_RECIPE_INTRO}</p>

          <div className="mt-6 space-y-5">
            {MANUAL_RECIPES.map((r) => (
              <article
                key={r.id}
                id={r.id}
                className="scroll-mt-24 break-inside-avoid overflow-hidden rounded-2xl border border-brand-100 bg-white shadow-card print:shadow-none"
              >
                <header className="flex items-start gap-3 border-b border-brand-100 bg-gradient-to-r from-brand-50 to-white px-5 py-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-base font-extrabold text-white">
                    {r.number}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold tracking-wide text-brand-700">비법 {r.number}</p>
                    <h3 className="mt-0.5 text-lg font-extrabold leading-snug text-ink-950 sm:text-xl">
                      <span aria-hidden="true" className="mr-1.5">
                        {r.emoji}
                      </span>
                      {r.title}
                    </h3>
                    <p className="mt-1 text-[13px] font-medium text-ink-500">{r.subtitle}</p>
                  </div>
                </header>

                <div className="space-y-5 px-5 py-5">
                  <section aria-label="언제 쓰나요?">
                    <h4 className="text-sm font-extrabold text-ink-700">① 언제 쓰나요?</h4>
                    <p className="mt-1.5 text-[15px] leading-7 text-ink-800">{r.when}</p>
                  </section>

                  <section aria-label="AI한테 그대로 시킬 말">
                    <h4 className="text-sm font-extrabold text-ink-700">② AI한테 그대로 시킬 말</h4>
                    <div className="mt-2 rounded-xl border-2 border-brand-200 bg-brand-50/70 px-4 py-3.5 text-[16px] font-semibold leading-7 text-ink-900">
                      {r.prompt}
                    </div>
                    <CopyButton
                      text={r.prompt}
                      prefix="📋"
                      label="이 말 그대로 복사하기"
                      copiedLabel="복사 완료! AI 채팅창에 붙여넣으세요"
                      className={COPY_BTN_CLASS}
                    />
                  </section>

                  <section aria-label="적용하면 이렇게 달라져요">
                    <h4 className="text-sm font-extrabold text-ink-700">③ 적용하면 이렇게 달라져요</h4>
                    <p className="mt-1.5 text-[15px] leading-7 text-ink-800">{r.after}</p>
                  </section>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ── 4장 ──────────────────────────────────────────────────── */}
        <section id="chapter-4" aria-labelledby="chapter-4-heading" className="mt-16 scroll-mt-24 print:mt-10">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-lg font-extrabold text-white">
              4
            </span>
            <div>
              <p className="text-xs font-bold tracking-wide text-brand-700">4장</p>
              <h2 id="chapter-4-heading" className="text-2xl font-extrabold tracking-tight text-ink-950 sm:text-[28px]">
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

        {/* ── 마무리 ───────────────────────────────────────────────── */}
        <section aria-labelledby="closing-heading" className="mt-14 rounded-2xl border-2 border-brand-200 bg-gradient-to-b from-brand-50 to-white px-5 py-8 text-center sm:px-8 print:mt-8">
          <h2 id="closing-heading" className="text-xl font-extrabold text-ink-950 sm:text-2xl">
            이제 시작할 준비가 다 됐어요! 🎉
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[15px] leading-7 text-ink-600">{MANUAL_CLOSING}</p>
          <div className="mt-5 flex flex-col items-center justify-center gap-2 sm:flex-row print:hidden">
            <Link
              href="/chat/wms-start?agent=new"
              className="inline-flex w-full items-center justify-center rounded-xl bg-brand-600 px-5 py-3 text-[15px] font-extrabold text-white shadow-card transition-colors hover:bg-brand-700 sm:w-auto"
            >
              🤖 내 AI 비서 데려오기 (시작하기)
            </Link>
            <Link
              href="/recipes"
              className="inline-flex w-full items-center justify-center rounded-xl border border-ink-200 bg-white px-5 py-3 text-[15px] font-bold text-ink-800 shadow-card transition-colors hover:bg-ink-50 sm:w-auto"
            >
              💡 따라하기 더 보기
            </Link>
            <PrintButton className="inline-flex w-full items-center justify-center rounded-xl border border-ink-200 bg-white px-5 py-3 text-[15px] font-bold text-ink-800 shadow-card transition-colors hover:bg-ink-50 sm:w-auto" />
          </div>
          <p className="mt-5 text-xs text-ink-400 print:hidden">
            웹 매뉴얼 북 주소:{" "}
            <Link href={MANUAL_URL_PATH} className="underline underline-offset-2 hover:text-ink-600">
              {SITE_URL.replace(/^https?:\/\//, "")}/manual
            </Link>
          </p>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
