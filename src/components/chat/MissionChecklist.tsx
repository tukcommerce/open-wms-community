"use client";

import Link from "next/link";
import { POINTS, type MissionState } from "@/lib/points";

/**
 * 첫 3일 성장 미션 체크리스트 — 워크스페이스 상단 카드.
 * ① #처음-오신-분 첫 인사 (+20점) ② 내 AI 비서 1명 데려오기 (+30점)
 * ③ 1단계 비법 하나 따라 해보고 '성공했어요!' 누르기 (+20점)
 */
export function MissionChecklist({
  missions,
  onOpenAgents,
}: {
  missions: MissionState;
  onOpenAgents: () => void;
}) {
  if (missions.doneCount >= 3) return null;

  const items = [
    {
      key: "greeting",
      done: missions.greeting,
      emoji: "👋",
      title: "#처음-오신-분에 첫 인사 남기기",
      points: POINTS.mission_greeting,
      action: (
        <Link href="/chat/wms-start" className="font-bold text-brand-700 underline underline-offset-2 hover:text-brand-800">
          인사하러 가기 →
        </Link>
      ),
    },
    {
      key: "agent",
      done: missions.agent,
      emoji: "🤖",
      title: "내 AI 비서 1명 데려오기",
      points: POINTS.mission_agent,
      action: (
        <button type="button" onClick={onOpenAgents} className="font-bold text-brand-700 underline underline-offset-2 hover:text-brand-800">
          비서 데려오기 →
        </button>
      ),
    },
    {
      key: "success",
      done: missions.success,
      emoji: "🙌",
      title: "1단계 비법 따라 해보고 '성공했어요!' 누르기",
      points: POINTS.mission_success,
      action: (
        <Link href="/recipes?stage=1" className="font-bold text-brand-700 underline underline-offset-2 hover:text-brand-800">
          1단계 무료 비법 →
        </Link>
      ),
    },
  ];

  return (
    <section
      aria-label="첫 3일 성장 미션"
      className="mx-auto mb-4 w-full max-w-3xl rounded-2xl border-2 border-brand-200 bg-gradient-to-r from-brand-50 to-white px-4 py-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[14px] font-extrabold text-ink-950">
          🌱 첫 3일 성장 미션{" "}
          <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-brand-700 ring-1 ring-inset ring-brand-200">
            {missions.doneCount}/3 완료
          </span>
        </p>
        <p className="text-[11px] font-medium text-ink-500">3가지를 다 하면 70점이 쌓여요!</p>
      </div>
      <ul className="mt-2.5 grid gap-2 sm:grid-cols-3">
        {items.map((it) => (
          <li
            key={it.key}
            className={`rounded-xl border px-3 py-2.5 text-[12px] leading-5 ${
              it.done ? "border-emerald-200 bg-emerald-50/70" : "border-ink-100 bg-white"
            }`}
          >
            <p className="flex items-start gap-1.5 font-bold text-ink-900">
              <span aria-hidden="true">{it.done ? "✅" : it.emoji}</span>
              <span className={it.done ? "text-emerald-800 line-through decoration-emerald-400" : ""}>{it.title}</span>
            </p>
            <p className="mt-1 flex items-center justify-between gap-2 text-ink-500">
              <span className="font-semibold text-brand-700">+{it.points}점</span>
              {it.done ? <span className="font-bold text-emerald-700">완료!</span> : it.action}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
