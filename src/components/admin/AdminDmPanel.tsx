"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { formatDateTime, formatTime } from "@/lib/format";
import type { DirectMessageView, DmThread, UserRole } from "@/lib/types";

const DM_MAX = 2000;

export interface DmMemberOption {
  id: string;
  nickname: string;
  avatar_emoji: string | null;
  avatar_url: string | null;
  role?: UserRole;
}

interface DmMemberSummary {
  id: string;
  nickname: string;
  avatar_emoji: string | null;
  avatar_url: string | null;
  role: string;
}

function roleLabelOf(role: string | undefined): string {
  if (role === "admin") return "👑 운영자";
  if (role === "staff") return "🛡️ 도우미";
  return "회원";
}

/**
 * /admin ✉️ 쪽지함 탭 — 왼쪽 회원 목록(안 읽은 건수 배지·프로필 사진) / 오른쪽 1:1 대화·답장 입력.
 * 회원 쪽지를 열면 자동으로 읽음 처리(is_read_by_admin = true)됩니다.
 */
export function AdminDmPanel({
  threads,
  members,
  selectedMemberId,
  onSelectMember,
  onThreadsChanged,
  enabled,
}: {
  threads: DmThread[];
  members: DmMemberOption[];
  selectedMemberId: string | null;
  onSelectMember: (id: string | null) => void;
  onThreadsChanged: () => void;
  enabled: boolean;
}) {
  const [messages, setMessages] = useState<DirectMessageView[]>([]);
  const [member, setMember] = useState<DmMemberSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const loadConversation = useCallback(
    async (memberId: string, notify: boolean) => {
      try {
        const res = await fetch(`/api/admin/dm?member_id=${encodeURIComponent(memberId)}`, { cache: "no-store" });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          enabled?: boolean;
          member?: DmMemberSummary | null;
          messages?: DirectMessageView[];
          error?: string;
        } | null;
        if (res.ok && data?.ok) {
          setMessages(data.messages ?? []);
          setMember(data.member ?? null);
          setError(null);
          if (notify) onThreadsChanged();
        } else if (res.status !== 401 && res.status !== 403) {
          setError(data?.error ?? "대화를 불러오지 못했어요.");
        }
      } catch {
        setError("인터넷 연결을 확인하고 다시 시도해 주세요.");
      }
    },
    [onThreadsChanged],
  );

  useEffect(() => {
    if (!selectedMemberId) {
      setMessages([]);
      setMember(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      await loadConversation(selectedMemberId, true);
      if (!cancelled) setLoading(false);
    })();
    const timer = window.setInterval(() => {
      void loadConversation(selectedMemberId, true);
    }, 12_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [selectedMemberId, loadConversation]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [selectedMemberId, messages.length]);

  async function send() {
    const body = text.trim();
    if (!body || sending || !selectedMemberId) return;
    if (body.length > DM_MAX) {
      setError(`쪽지는 ${DM_MAX}자 이하로 적어 주세요.`);
      return;
    }
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/dm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ member_id: selectedMemberId, body }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        message?: DirectMessageView;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setError(data?.error ?? `쪽지를 보내지 못했어요 (HTTP ${res.status})`);
        return;
      }
      if (data.message) {
        const created = data.message;
        setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      }
      setText("");
      onThreadsChanged();
    } catch {
      setError("인터넷 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setSending(false);
    }
  }

  const selectedFromList = selectedMemberId ? members.find((m) => m.id === selectedMemberId) ?? null : null;
  const displayMember = member ?? selectedFromList;
  const selectedInThreads = selectedMemberId ? threads.some((t) => t.member_id === selectedMemberId) : false;
  const showSynthetic = Boolean(selectedMemberId && !selectedInThreads && selectedFromList);

  const row = (t: {
    member_id: string;
    nickname: string;
    avatar_emoji: string | null;
    avatar_url: string | null;
    last_body?: string;
    last_sender_role?: "member" | "admin";
    last_created_at?: string;
    unread_count?: number;
  }) => {
    const active = t.member_id === selectedMemberId;
    return (
      <button
        key={t.member_id}
        type="button"
        onClick={() => onSelectMember(t.member_id)}
        className={`w-full rounded-xl border px-2.5 py-2 text-left transition-colors ${
          active ? "border-brand-300 bg-brand-50" : "border-transparent bg-white hover:bg-ink-50"
        }`}
      >
        <div className="flex items-center gap-2">
          <Avatar emoji={t.avatar_emoji} label={t.nickname} imageUrl={t.avatar_url} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <span className="truncate text-[13px] font-bold text-ink-900">{t.nickname}</span>
              {(t.unread_count ?? 0) > 0 ? (
                <span className="ml-auto flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white">
                  {(t.unread_count ?? 0) > 99 ? "99+" : t.unread_count}
                </span>
              ) : t.last_created_at ? (
                <span className="ml-auto shrink-0 text-[10px] text-ink-400">{formatTime(t.last_created_at)}</span>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-[11px] text-ink-500">
              {t.last_body ? `${t.last_sender_role === "admin" ? "↳ " : ""}${t.last_body}` : "새 대화 — 아직 쪽지가 없어요"}
            </p>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="mt-4 flex h-[620px] overflow-hidden rounded-2xl border border-ink-100 bg-white">
      {/* 왼쪽: 쪽지가 온 회원 목록 */}
      <aside
        className={`${selectedMemberId ? "hidden sm:flex" : "flex"} w-full shrink-0 flex-col border-r border-ink-100 bg-ink-50/40 sm:w-[290px]`}
        aria-label="쪽지 스레드 목록"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-ink-100 px-3 py-2.5">
          <p className="text-[12px] font-extrabold text-ink-700">쪽지 온 회원</p>
          <span className="text-[11px] text-ink-400">{threads.length}명</span>
        </div>
        <div className="scrollbar-thin flex-1 space-y-1 overflow-y-auto p-2">
          {!enabled ? (
            <p className="rounded-xl border border-dashed border-ink-200 bg-white p-4 text-center text-[12px] leading-5 text-ink-500">
              쪽지 기능을 준비 중이에요.
            </p>
          ) : threads.length === 0 && !showSynthetic ? (
            <p className="rounded-xl border border-dashed border-ink-200 bg-white p-4 text-center text-[12px] leading-5 text-ink-500">
              아직 회원이 보낸 쪽지가 없어요.
            </p>
          ) : (
            <>
              {showSynthetic && selectedFromList
                ? row({
                    member_id: selectedFromList.id,
                    nickname: selectedFromList.nickname,
                    avatar_emoji: selectedFromList.avatar_emoji,
                    avatar_url: selectedFromList.avatar_url,
                  })
                : null}
              {threads.map((t) =>
                row({
                  member_id: t.member_id,
                  nickname: t.nickname,
                  avatar_emoji: t.avatar_emoji,
                  avatar_url: t.avatar_url,
                  last_body: t.last_body,
                  last_sender_role: t.last_sender_role,
                  last_created_at: t.last_created_at,
                  unread_count: t.unread_count,
                }),
              )}
            </>
          )}
        </div>
      </aside>

      {/* 오른쪽: 선택한 회원과의 1:1 대화 */}
      <section
        className={`${selectedMemberId ? "flex" : "hidden sm:flex"} min-w-0 flex-1 flex-col`}
        aria-label="1:1 쪽지 대화"
      >
        {!selectedMemberId ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-[13px] text-ink-500">
            <p className="text-3xl" aria-hidden="true">
              ✉️
            </p>
            <p className="mt-2 font-bold text-ink-700">왼쪽에서 회원을 선택하면 대화가 열려요</p>
            <p className="mt-1 text-[12px]">회원관리 탭의 ‘✉️ 쪽지’ 버튼으로 바로 열 수도 있어요.</p>
          </div>
        ) : (
          <>
            <header className="flex shrink-0 items-center gap-2 border-b border-ink-100 bg-white px-3 py-2.5">
              <button
                type="button"
                onClick={() => onSelectMember(null)}
                className="rounded-md p-1 text-ink-500 hover:bg-ink-100 sm:hidden"
                aria-label="회원 목록으로"
              >
                ←
              </button>
              <Avatar
                emoji={displayMember?.avatar_emoji}
                label={displayMember?.nickname}
                imageUrl={displayMember?.avatar_url}
                size="md"
              />
              <div className="min-w-0">
                <p className="truncate text-[14px] font-extrabold text-ink-950">
                  {displayMember?.nickname ?? "회원"}
                </p>
                <p className="text-[11px] text-ink-500">{roleLabelOf(displayMember?.role)} · 1:1 쪽지</p>
              </div>
            </header>

            <div
              ref={scrollRef}
              className="scrollbar-thin flex-1 space-y-3 overflow-y-auto bg-ink-50/50 px-3 py-3"
              aria-label="쪽지 대화 내역"
            >
              {loading && messages.length === 0 ? (
                <p className="px-2 py-8 text-center text-sm text-ink-400">대화를 불러오는 중…</p>
              ) : !enabled ? (
                <div className="mx-auto mt-8 max-w-sm rounded-xl border border-dashed border-ink-200 bg-white p-5 text-center text-[13px] leading-6 text-ink-600">
                  쪽지 기능을 준비 중이에요. Supabase SQL Editor에서{" "}
                  <code className="rounded bg-ink-100 px-1 py-0.5 font-mono text-[11px]">
                    supabase/upgrade-2026-12-20-avatar-dm.sql
                  </code>{" "}
                  을 실행해 주세요.
                </div>
              ) : messages.length === 0 ? (
                <p className="px-2 py-8 text-center text-[13px] text-ink-500">
                  아직 주고받은 쪽지가 없어요. 먼저 인사 쪽지를 보내 보세요.
                </p>
              ) : (
                messages.map((m) => {
                  const fromMember = m.sender_role === "member";
                  return (
                    <div key={m.id} className={`flex gap-2 ${fromMember ? "justify-start" : "justify-end"}`}>
                      {fromMember ? (
                        <div className="shrink-0 self-end">
                          <Avatar
                            emoji={m.sender_avatar_emoji}
                            label={m.sender_name}
                            imageUrl={m.sender_avatar_url}
                            size="sm"
                          />
                        </div>
                      ) : null}
                      <div className={`flex max-w-[80%] flex-col ${fromMember ? "items-start" : "items-end"}`}>
                        {fromMember ? (
                          <span className="mb-1 ml-0.5 text-[11px] font-bold text-ink-600">
                            {m.sender_name || displayMember?.nickname || "회원"}
                          </span>
                        ) : (
                          <span className="mb-1 mr-0.5 text-[11px] font-bold text-indigo-600">
                            {m.sender_name || "운영팀"} · 운영팀
                          </span>
                        )}
                        <p
                          className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-[13px] leading-6 ${
                            fromMember
                              ? "rounded-bl-md border border-ink-100 bg-white text-ink-800"
                              : "rounded-br-md bg-brand-600 text-white"
                          }`}
                        >
                          {m.body}
                        </p>
                        <time
                          className="mt-0.5 px-1 text-[10px] text-ink-400"
                          dateTime={m.created_at}
                          title={formatDateTime(m.created_at)}
                        >
                          {formatTime(m.created_at)}
                        </time>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {enabled ? (
              <div className="shrink-0 border-t border-ink-100 bg-white px-3 py-2.5">
                {error ? (
                  <p role="alert" className="mb-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[12px] font-medium text-red-700">
                    {error}
                  </p>
                ) : null}
                <div className="flex items-end gap-2">
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    rows={2}
                    maxLength={DM_MAX}
                    placeholder="회원에게 보낼 답장을 적어 주세요… (Enter 전송 · Shift+Enter 줄바꿈)"
                    className="input min-h-[46px] flex-1 resize-none !py-2 !text-[13px]"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        void send();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => void send()}
                    disabled={sending || !text.trim()}
                    className="btn-primary shrink-0 !px-3.5 !py-2 !text-[13px] disabled:opacity-50"
                  >
                    {sending ? "보내는 중…" : "답장 보내기"}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] leading-4 text-ink-400">
                  회원이 /chat 의 ‘✉️ 운영자에게 쪽지’에서 바로 답장을 받아 볼 수 있어요. (답장은 회원의 안 읽은 배지로 표시)
                </p>
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
