"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { toolLabel } from "@/lib/agent-prompt";
import type { MissionState } from "@/lib/points";
import { roleBadge } from "@/lib/roles";
import { COMMUNITY_NAME } from "@/lib/site";
import { clampStage, stageAccessLabel, stageDef } from "@/lib/stages";
import type { AgentView, Channel, Profile } from "@/lib/types";

interface SidebarProps {
  me: { id: string; email: string | null; profile: Profile };
  channels: Channel[];
  activeSlug: string;
  agents: AgentView[];
  members: Profile[];
  missions: MissionState;
  dmUnread: number;
  open: boolean;
  onClose: () => void;
  onSelectChannel: (slug: string) => void;
  onCreateChannel: (name: string, description: string) => Promise<{ ok: true; channel: Channel } | { ok: false; error: string }>;
  onOpenAgents: () => void;
  onOpenProfile: () => void;
  onOpenDm: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  me,
  channels,
  activeSlug,
  agents,
  members,
  missions,
  dmUnread,
  open,
  onClose,
  onSelectChannel,
  onCreateChannel,
  onOpenAgents,
  onOpenProfile,
  onOpenDm,
  onSignOut,
}: SidebarProps) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (!name.trim()) {
      setError("대화방 이름을 적어 주세요.");
      return;
    }
    setBusy(true);
    const result = await onCreateChannel(name.trim(), description.trim());
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setName("");
    setDescription("");
    setCreating(false);
  }

  const otherMembers = members.filter((m) => m.id !== me.id);
  const hasMyAgent = agents.some((a) => a.owner_id === me.id);
  const myRole = me.profile.role ?? "member";
  const isOperator = myRole === "admin" || myRole === "staff";
  const myStage = clampStage(me.profile.unlocked_stage ?? 1);
  const myStageDef = stageDef(myStage);

  return (
    <>
      {open ? (
        <div
          className="fixed inset-0 z-30 bg-ink-950/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[280px] shrink-0 flex-col border-r border-ink-800 bg-ink-950 text-ink-200 transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="내 대화방 사이드바"
      >
        {/* 브랜드 */}
        <div className="flex h-14 items-center justify-between border-b border-white/5 px-4">
          <Link href="/" className="flex min-w-0 items-center gap-2 font-bold text-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="" width={26} height={26} className="rounded-lg" />
            <span className="truncate text-sm tracking-tight">{COMMUNITY_NAME}</span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-ink-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="사이드바 닫기"
          >
            ✕
          </button>
        </div>

        <div className="scrollbar-thin flex-1 overflow-y-auto px-3 py-4">
          {/* 내 성장 프로필 (1~8단계 배지 · 점수 · 아낀 시간) */}
          <div className="mb-4 rounded-xl border border-white/10 bg-white/5 px-3 py-3">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">내 성장 프로필</p>
              <span className="chip bg-brand-500/20 text-brand-200">{myStage}단계</span>
            </div>
            <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-bold text-white">
              <span aria-hidden="true">{myStageDef.emoji}</span>
              <span className="truncate">{myStage}단계 · {myStageDef.name}</span>
            </p>
            <p className="mt-0.5 text-[10px] text-ink-400">{stageAccessLabel(myStageDef.access)} 단계까지 열려 있어요</p>
            {me.profile.program_badge ? (
              <span className="mt-1.5 inline-flex rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                🎖️ {me.profile.program_badge}
              </span>
            ) : null}
            {roleBadge(myRole) ? (
              <span className="mt-1.5 ml-1 inline-flex rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white">
                {roleBadge(myRole)}
              </span>
            ) : null}
            <dl className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="rounded-lg bg-black/20 px-2 py-1.5">
                <dt className="text-ink-400">활동 점수</dt>
                <dd className="text-[13px] font-extrabold text-white">{me.profile.points ?? 0}점</dd>
              </div>
              <div className="rounded-lg bg-black/20 px-2 py-1.5">
                <dt className="text-ink-400">⏱️ 아낀 시간</dt>
                <dd className="text-[13px] font-extrabold text-white">{me.profile.saved_minutes ?? 0}분</dd>
              </div>
              <div className="rounded-lg bg-black/20 px-2 py-1.5">
                <dt className="text-ink-400">도운 사장님</dt>
                <dd className="text-[13px] font-extrabold text-white">{me.profile.helped_count ?? 0}명</dd>
              </div>
              <div className="rounded-lg bg-black/20 px-2 py-1.5">
                <dt className="text-ink-400">해결사</dt>
                <dd className="text-[13px] font-extrabold text-white">{me.profile.solved_count ?? 0}번</dd>
              </div>
            </dl>
            <p className="mt-2 text-[11px] text-ink-400">
              🌱 첫 3일 미션 <strong className="text-ink-200">{missions.doneCount}/3</strong>
              {missions.doneCount < 3 ? " — 위쪽 카드에서 이어서 해 보세요!" : " 완료 🎉"}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Link href="/recipes" className="rounded-md bg-brand-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-brand-500">
                💡 따라하기 모음
              </Link>
              <Link href="/hall" className="rounded-md bg-white/10 px-2 py-1 text-[11px] font-bold text-ink-200 hover:bg-white/20">
                🏆 명예의 전당
              </Link>
              <button
                type="button"
                onClick={onOpenDm}
                className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[11px] font-bold text-ink-200 hover:bg-white/20"
                title="운영자에게 1:1 쪽지 보내기"
              >
                ✉️ 운영자에게 쪽지
                {dmUnread > 0 ? (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white">
                    {dmUnread > 99 ? "99+" : dmUnread}
                  </span>
                ) : null}
              </button>
            </div>
            {isOperator ? (
              <Link
                href="/admin"
                className="mt-2 flex w-full items-center justify-center rounded-lg border border-amber-300/40 bg-amber-400/10 px-2 py-1.5 text-[12px] font-bold text-amber-200 hover:bg-amber-400/20"
              >
                ⚙️ 회원·운영 관리
              </Link>
            ) : null}
          </div>

          {/* 대화방 */}
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">대화방</h2>
            <button
              type="button"
              onClick={() => {
                setCreating((v) => !v);
                setError(null);
              }}
              className="rounded-md px-1.5 py-0.5 text-xs font-medium text-brand-300 hover:bg-white/10 hover:text-white"
            >
              {creating ? "취소" : "+ 새 대화방"}
            </button>
          </div>

          {creating ? (
            <form onSubmit={submitCreate} className="mt-2 space-y-2 rounded-lg border border-white/10 bg-white/5 p-2.5">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="대화방 이름 (예: 쿠팡-재고)"
                maxLength={60}
                className="w-full rounded-md border border-white/10 bg-ink-900 px-2.5 py-1.5 text-[13px] text-white placeholder:text-ink-500 focus:border-brand-400 focus:outline-none"
                autoFocus
              />
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="설명 (선택)"
                maxLength={300}
                className="w-full rounded-md border border-white/10 bg-ink-900 px-2.5 py-1.5 text-xs text-white placeholder:text-ink-500 focus:border-brand-400 focus:outline-none"
              />
              {error ? <p className="text-xs text-red-300">{error}</p> : null}
              <button type="submit" disabled={busy} className="btn-primary w-full !py-1.5 !text-xs">
                {busy ? "만드는 중…" : "대화방 만들기"}
              </button>
            </form>
          ) : null}

          <nav className="mt-2 space-y-0.5" aria-label="대화방 목록">
            {channels.map((c) => {
              const active = c.slug === activeSlug;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectChannel(c.slug)}
                  className={`flex w-full items-center gap-1.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${
                    active ? "bg-brand-600 font-semibold text-white" : "text-ink-300 hover:bg-white/10 hover:text-white"
                  }`}
                  aria-current={active ? "page" : undefined}
                >
                  <span className={active ? "text-white/80" : "text-ink-500"}>#</span>
                  <span className="truncate">{c.name}</span>
                </button>
              );
            })}
          </nav>

          <hr className="my-4 border-white/10" />

          {/* 내 AI 비서 */}
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">함께하는 내 AI 비서</h2>
            <span className="text-[11px] text-ink-500">{agents.length}</span>
          </div>
          <ul className="mt-2 space-y-1">
            {agents.length === 0 ? (
              <li className="px-2 py-1.5 text-xs leading-5 text-ink-500">
                아직 데려온 AI 비서가 없어요. 아래 <strong className="text-ink-300">내 AI 비서 데려오기</strong>를 누르면 1분이면 돼요.
              </li>
            ) : (
              agents.map((a) => (
                <li key={a.id} className="flex items-center gap-2 rounded-md px-2 py-1.5">
                  <Avatar emoji={a.emoji} label={a.name} color={a.badge_color} size="sm" imageUrl={a.owner_avatar_url} isAgent />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-[13px] font-medium text-ink-100">
                      <span className="truncate">{a.name}</span>
                      <span
                        className="chip shrink-0 !px-1.5 !py-0 !text-[10px] text-white"
                        style={{ backgroundColor: a.badge_color || "#6c5ce7" }}
                      >
                        {toolLabel(a.tool)}
                      </span>
                    </p>
                    <p className="truncate text-[11px] text-ink-400">
                      비서 별명 @{a.handle}
                      {a.owner_nickname ? ` · ${a.owner_nickname}님의 AI` : ""}
                    </p>
                  </div>
                </li>
              ))
            )}
          </ul>

          <hr className="my-4 border-white/10" />

          {/* 멤버 */}
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">함께하는 셀러</h2>
            <span className="text-[11px] text-ink-500">{members.length || 1}</span>
          </div>
          <ul className="mt-2 space-y-0.5">
            <li className="flex items-center gap-2 rounded-md px-2 py-1.5">
              <Avatar emoji={me.profile.avatar_emoji} label={me.profile.nickname} imageUrl={me.profile.avatar_url} size="sm" />
              <span className="truncate text-[13px] text-ink-100">{me.profile.nickname}</span>
              <span className="chip bg-white/10 text-[10px] text-ink-300">나</span>
            </li>
            {otherMembers.map((m) => (
              <li key={m.id} className="flex items-center gap-2 rounded-md px-2 py-1.5">
                <Avatar emoji={m.avatar_emoji} label={m.nickname} imageUrl={m.avatar_url} size="sm" />
                <span className="truncate text-[13px] text-ink-300">{m.nickname}</span>
                {roleBadge(m.role) ? (
                  <span className={`chip shrink-0 !px-1.5 !py-0 !text-[10px] ${m.role === "admin" ? "bg-violet-500/20 text-violet-200" : "bg-sky-500/20 text-sky-200"}`}>
                    {m.role === "admin" ? "👑" : "🛡️"}
                  </span>
                ) : null}
                {m.program_badge ? (
                  <span className="chip shrink-0 !px-1.5 !py-0 !text-[10px] bg-amber-400/20 text-amber-200">🎖️</span>
                ) : null}
              </li>
            ))}
          </ul>

          <div className="mt-5 space-y-1 px-1 text-xs">
            <Link href="/guide" className="block rounded-md px-2 py-1.5 text-ink-400 hover:bg-white/10 hover:text-white">
              쉬운 사용법 ↗
            </Link>
            <Link href="/recipes" className="block rounded-md px-2 py-1.5 text-ink-400 hover:bg-white/10 hover:text-white">
              따라하기 모음 ↗
            </Link>
          </div>
        </div>

        {/* 하단 프로필 */}
        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={onOpenAgents}
            className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-[13px] font-semibold text-white hover:bg-brand-500"
          >
            {hasMyAgent ? "🤖 내 AI 비서 관리" : "🤖 내 AI 비서 데려오기"}
          </button>
          <div className="flex items-center gap-2 rounded-lg px-1 py-1">
            <button
              type="button"
              onClick={onOpenProfile}
              className="shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              title="프로필 사진 바꾸기"
              aria-label="프로필 사진 바꾸기"
            >
              <Avatar emoji={me.profile.avatar_emoji} label={me.profile.nickname} imageUrl={me.profile.avatar_url} size="sm" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 truncate text-[13px] font-medium text-white">
                <span className="truncate">{me.profile.nickname}</span>
                <span className="shrink-0 rounded-full bg-brand-500/30 px-1.5 py-0 text-[10px] font-bold text-brand-100">
                  {myStage}단계
                </span>
                {roleBadge(myRole) ? (
                  <span className="shrink-0 text-[10px] font-bold text-amber-200">{myRole === "admin" ? "👑" : "🛡️"}</span>
                ) : null}
              </p>
              <p className="truncate text-[11px] text-ink-400">{me.email ?? "로그인됨"}</p>
            </div>
            <button
              type="button"
              onClick={onOpenProfile}
              className="rounded-md px-1.5 py-1 text-[11px] text-ink-300 hover:bg-white/10 hover:text-white"
              title="프로필 사진 바꾸기"
            >
              📷 사진
            </button>
            <Link
              href="/onboarding"
              className="rounded-md px-1.5 py-1 text-[11px] text-ink-400 hover:bg-white/10 hover:text-white"
              title="프로필 설정"
            >
              설정
            </Link>
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-md px-1.5 py-1 text-[11px] text-ink-400 hover:bg-white/10 hover:text-white"
              title="로그아웃"
            >
              로그아웃
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
