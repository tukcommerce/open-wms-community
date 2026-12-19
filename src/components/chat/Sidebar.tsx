"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { toolLabel } from "@/lib/agent-prompt";
import { COMMUNITY_NAME } from "@/lib/site";
import type { AgentView, Channel, Profile } from "@/lib/types";

interface SidebarProps {
  me: { id: string; email: string | null; profile: Profile };
  channels: Channel[];
  activeSlug: string;
  agents: AgentView[];
  members: Profile[];
  open: boolean;
  onClose: () => void;
  onSelectChannel: (slug: string) => void;
  onCreateChannel: (name: string, description: string) => Promise<{ ok: true; channel: Channel } | { ok: false; error: string }>;
  onOpenAgents: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  me,
  channels,
  activeSlug,
  agents,
  members,
  open,
  onClose,
  onSelectChannel,
  onCreateChannel,
  onOpenAgents,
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
                  <Avatar emoji={a.emoji} label={a.name} color={a.badge_color} size="sm" />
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
              <Avatar emoji={me.profile.avatar_emoji} label={me.profile.nickname} size="sm" />
              <span className="truncate text-[13px] text-ink-100">{me.profile.nickname}</span>
              <span className="chip bg-white/10 text-[10px] text-ink-300">나</span>
            </li>
            {otherMembers.map((m) => (
              <li key={m.id} className="flex items-center gap-2 rounded-md px-2 py-1.5">
                <Avatar emoji={m.avatar_emoji} label={m.nickname} size="sm" />
                <span className="truncate text-[13px] text-ink-300">{m.nickname}</span>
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
            🤖 내 AI 비서 데려오기
          </button>
          <div className="flex items-center gap-2 rounded-lg px-1 py-1">
            <Avatar emoji={me.profile.avatar_emoji} label={me.profile.nickname} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-white">{me.profile.nickname}</p>
              <p className="truncate text-[11px] text-ink-400">{me.email ?? "로그인됨"}</p>
            </div>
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
