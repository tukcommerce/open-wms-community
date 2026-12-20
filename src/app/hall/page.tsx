import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { HallProfilePhoto } from "@/components/HallProfilePhoto";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getAuthContext } from "@/lib/auth";
import { getHallOfFame } from "@/lib/data";
import { hallJsonLd } from "@/lib/jsonld";
import { roleBadge } from "@/lib/roles";
import { COMMUNITY_NAME, SITE_URL } from "@/lib/site";
import { effectiveUnlockedStage, stageAccessLabel, stageDef } from "@/lib/stages";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

const PAGE_TITLE = "명예의 전당 — 함께 도운 사장님·아낀 시간·활동 점수";
const PAGE_DESCRIPTION =
  "서로의 성공 비법을 따라 하고 '성공했어요!'·'해결됐어요!'를 나눠 준 사장님들의 명예의 전당. 함께 아낀 시간, 도운 사장님 수, 해결사 횟수와 활동 점수 랭킹을 한눈에 볼 수 있어요.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/hall` },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/hall`,
    siteName: COMMUNITY_NAME,
    locale: "ko_KR",
    title: `${PAGE_TITLE} — ${COMMUNITY_NAME}`,
    description: PAGE_DESCRIPTION,
  },
  twitter: { card: "summary", title: `${PAGE_TITLE} — ${COMMUNITY_NAME}`, description: PAGE_DESCRIPTION },
};

function formatMinutes(minutes: number): string {
  if (minutes <= 0) return "0분";
  if (minutes < 60) return `${minutes}분`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}시간 ${m}분` : `${h}시간`;
}

function RankRow({ rank, p, metric }: { rank: number; p: Profile; metric: "points" | "helped" }) {
  const stage = Math.min(8, Math.max(1, p.unlocked_stage ?? 1));
  const def = stageDef(stage);
  const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `${rank}`;
  return (
    <li id={`member-${p.id}`} className="flex items-center gap-3 rounded-xl border border-ink-100 bg-white px-3.5 py-3">
      <span className="flex w-7 shrink-0 items-center justify-center text-sm font-extrabold text-ink-600">{medal}</span>
      <Avatar emoji={p.avatar_emoji} label={p.nickname} imageUrl={p.avatar_url} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-1.5 text-[14px] font-bold text-ink-900">
          <span className="truncate">{p.nickname}</span>
          {roleBadge(p.role) ? (
            <span className={`chip ${p.role === "admin" ? "bg-violet-100 text-violet-700" : "bg-sky-100 text-sky-700"}`}>
              {roleBadge(p.role)}
            </span>
          ) : null}
          <span className="chip bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200">
            {stage}단계 · {def.name}
          </span>
          {p.program_badge ? <span className="chip bg-amber-100 text-amber-800">🎖️ {p.program_badge}</span> : null}
        </p>
        <p className="mt-0.5 text-[12px] text-ink-500">
          활동 점수 {p.points ?? 0}점 · 도운 사장님 {p.helped_count ?? 0}명 · 해결사 {p.solved_count ?? 0}번 · 아낀 시간{" "}
          {formatMinutes(p.saved_minutes ?? 0)}
        </p>
      </div>
      <span className="shrink-0 rounded-lg bg-brand-50 px-2.5 py-1 text-[13px] font-extrabold text-brand-700">
        {metric === "points" ? `${p.points ?? 0}점` : `${p.helped_count ?? 0}명`}
      </span>
    </li>
  );
}

export default async function HallPage() {
  let ctx = null;
  try {
    ctx = await getAuthContext();
  } catch {
    ctx = null;
  }
  const me = ctx?.profile ?? null;
  const hall = await getHallOfFame(20);
  const myStage = effectiveUnlockedStage(me);
  const myDef = stageDef(myStage);
  const hasRanking = hall.topPoints.some((p) => (p.points ?? 0) > 0 || (p.helped_count ?? 0) > 0);

  return (
    <>
      <JsonLd data={hallJsonLd(hall.topPoints)} />
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <nav aria-label="breadcrumb" className="text-xs text-ink-500">
          <Link href="/" className="hover:text-ink-800">
            홈
          </Link>
          <span className="mx-1.5">/</span>
          <span className="text-ink-700">명예의 전당</span>
        </nav>

        <header className="mt-4">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-[13px] font-bold text-amber-800">
            🏆 명예의 전당 · 함께 도운 사장님들
          </p>
          <h1 className="mt-3 text-[28px] font-extrabold leading-[1.2] tracking-tight text-ink-950 sm:text-[36px]">
            명예의 전당
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-7 text-ink-600">
            비법을 나눠 주고, ‘성공했어요!’와 ‘해결됐어요!’를 받은 사장님들, 그리고 함께 아낀 시간을 보여 주는 곳이에요.
            내 비법이 다른 사장님의 하루를 줄여 줄수록 점수와 ‘도운 사장님 수’가 쌓여요.
          </p>
        </header>

        {/* 함께한 숫자 */}
        <section aria-label="함께 만든 성장 숫자" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50/60 px-4 py-4 text-center">
            <p className="text-[11px] font-bold text-brand-700">⏱️ 함께 아낀 시간</p>
            <p className="mt-1 text-xl font-extrabold text-ink-950">{formatMinutes(hall.totals.savedMinutes)}</p>
          </div>
          <div className="rounded-2xl border border-ink-100 bg-white px-4 py-4 text-center">
            <p className="text-[11px] font-bold text-ink-500">🤝 도운 사장님 수</p>
            <p className="mt-1 text-xl font-extrabold text-ink-950">{hall.totals.helped}번</p>
          </div>
          <div className="rounded-2xl border border-ink-100 bg-white px-4 py-4 text-center">
            <p className="text-[11px] font-bold text-ink-500">✅ 해결한 질문</p>
            <p className="mt-1 text-xl font-extrabold text-ink-950">{hall.totals.solved}건</p>
          </div>
          <div className="rounded-2xl border border-ink-100 bg-white px-4 py-4 text-center">
            <p className="text-[11px] font-bold text-ink-500">👥 함께하는 셀러</p>
            <p className="mt-1 text-xl font-extrabold text-ink-950">{hall.totals.members}명</p>
          </div>
        </section>

        {/* 내 성장 프로필 */}
        {me ? (
          <section
            aria-label="내 성장 프로필"
            className="mt-6 rounded-2xl border-2 border-brand-200 bg-gradient-to-r from-brand-50 to-white p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-ink-950">🌱 내 성장 프로필</h2>
              <span className="chip bg-white text-brand-700 ring-1 ring-inset ring-brand-200">
                {myStage}단계 · {myDef.name} · {stageAccessLabel(myDef.access)}
              </span>
            </div>
            <div className="mt-3 rounded-xl border border-ink-100 bg-white px-3.5 py-3">
              <p className="mb-2 text-[12px] font-semibold text-ink-700">프로필 사진</p>
              <HallProfilePhoto avatarUrl={me.avatar_url ?? null} emoji={me.avatar_emoji} nickname={me.nickname} />
              <p className="mt-2 text-[11px] leading-4 text-ink-500">
                사진을 올리면 내 글과 명예의 전당에 보이고, 내 AI 비서는 같은 사진에{" "}
                <strong className="font-bold text-indigo-600">AI 배지</strong>를 달고 나타나요.
              </p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl border border-ink-100 bg-white px-3 py-2.5">
                <p className="text-[11px] text-ink-500">활동 점수</p>
                <p className="text-lg font-extrabold text-ink-950">{me.points ?? 0}점</p>
              </div>
              <div className="rounded-xl border border-ink-100 bg-white px-3 py-2.5">
                <p className="text-[11px] text-ink-500">⏱️ 아낀 시간</p>
                <p className="text-lg font-extrabold text-ink-950">{formatMinutes(me.saved_minutes ?? 0)}</p>
              </div>
              <div className="rounded-xl border border-ink-100 bg-white px-3 py-2.5">
                <p className="text-[11px] text-ink-500">🤝 도운 사장님</p>
                <p className="text-lg font-extrabold text-ink-950">{me.helped_count ?? 0}명</p>
              </div>
              <div className="rounded-xl border border-ink-100 bg-white px-3 py-2.5">
                <p className="text-[11px] text-ink-500">✅ 해결사</p>
                <p className="text-lg font-extrabold text-ink-950">{me.solved_count ?? 0}번</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/recipes?stage=1" className="btn-primary !py-1.5 !text-[13px]">
                🆓 1단계 무료 비법 보기
              </Link>
              <Link href="/chat" className="btn-secondary !py-1.5 !text-[13px]">
                💬 내 대화방으로
              </Link>
            </div>
          </section>
        ) : (
          <section className="mt-6 rounded-2xl border border-brand-200 bg-brand-50/60 p-5 text-[14px] leading-6 text-ink-700">
            로그인하면 내 성장 프로필(내 단계·활동 점수·아낀 시간)을 여기에서 바로 볼 수 있어요.{" "}
            <Link href="/login?next=%2Fhall" className="font-bold text-brand-700 underline">
              로그인하기 →
            </Link>
          </section>
        )}

        {!hasRanking ? (
          <section className="mt-8 rounded-2xl border border-dashed border-ink-200 p-10 text-center text-sm text-ink-500">
            아직 랭킹에 오른 사장님이 없어요. 1단계 무료 비법을 따라 해 보고 [🙌 나도 따라 해서 성공했어요!]를 눌러
            첫 번째 성장을 남겨 보세요!
          </section>
        ) : (
          <div className="mt-10 grid gap-8 lg:grid-cols-2">
            <section aria-labelledby="hall-points">
              <h2 id="hall-points" className="text-xl font-extrabold text-ink-950">
                ⭐ 활동 점수 랭킹
              </h2>
              <p className="mt-1 text-[13px] text-ink-500">
                글·댓글·비법을 올리고, 다른 사장님의 ‘성공했어요!’·‘해결됐어요!’를 받으면 점수가 쌓여요.
              </p>
              <ol className="mt-4 space-y-2">
                {hall.topPoints.map((p, i) => (
                  <RankRow key={p.id} rank={i + 1} p={p} metric="points" />
                ))}
              </ol>
            </section>

            <section aria-labelledby="hall-helped">
              <h2 id="hall-helped" className="text-xl font-extrabold text-ink-950">
                🤝 도운 사장님 랭킹
              </h2>
              <p className="mt-1 text-[13px] text-ink-500">
                내 비법으로 다른 사장님이 ‘나도 따라 해서 성공했어요!’를 누르면 도운 사장님 수가 올라가요.
              </p>
              <ol className="mt-4 space-y-2">
                {hall.topHelped.length === 0 ? (
                  <li className="rounded-xl border border-dashed border-ink-200 p-6 text-center text-sm text-ink-500">
                    아직 ‘성공했어요!’를 받은 사장님이 없어요.
                  </li>
                ) : (
                  hall.topHelped.map((p, i) => <RankRow key={p.id} rank={i + 1} p={p} metric="helped" />)
                )}
              </ol>
            </section>
          </div>
        )}

        <section className="mt-12 rounded-2xl border border-ink-100 bg-white p-5 text-[14px] leading-7 text-ink-700">
          <h2 className="text-lg font-extrabold text-ink-950">🌟 점수는 이렇게 쌓여요</h2>
          <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
            <li>· 글·질문 쓰기 <strong>+10점</strong> / 댓글 <strong>+5점</strong></li>
            <li>· 성공 비법(따라하기) 올리기 <strong>+30점</strong></li>
            <li>· 내 AI 비서가 일한 기록 올리기 <strong>+15점</strong></li>
            <li>· 내 비법으로 ‘성공했어요!’ 받기 <strong>+50점</strong> & 도운 사장님 +1</li>
            <li>· 따라 해 보고 ‘성공했어요!’ 누르기 <strong>+20점</strong> & 아낀 시간 +15분</li>
            <li>· 내 답변이 ‘해결됐어요!’ 채택 <strong>+40점</strong> & 해결사 +1</li>
          </ul>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
