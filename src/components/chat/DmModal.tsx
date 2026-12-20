"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { formatDateTime, formatTime } from "@/lib/format";
import type { DirectMessageView } from "@/lib/types";

const DM_MAX = 2000;

/**
 * 회원 ↔ 운영자(도우미 포함) 1:1 쪽지 모달.
 * - 열면 GET /api/dm 으로 내 대화를 불러오고 운영자 답장을 읽음 처리합니다.
 * - 열고 있는 동안 15초마다 새 답장을 확인합니다.
 */
export function DmModal({
  open,
  onClose,
  onRead,
}: {
  open: boolean;
  onClose: () => void;
  /** 운영자 답장을 읽음 처리했을 때 호출 — 사이드바 빨간 배지를 지웁니다. */
  onRead?: () => void;
}) {
  const [messages, setMessages] = useState<DirectMessageView[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/dm", { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        enabled?: boolean;
        messages?: DirectMessageView[];
        error?: string;
      } | null;
      if (res.ok && data?.ok) {
        setEnabled(data.enabled !== false);
        setMessages(data.messages ?? []);
        if (data.enabled !== false) onRead?.();
        setError(null);
      } else if (res.status !== 401) {
        setError(data?.error ?? "쪽지를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.");
      }
    } catch {
      setError("인터넷 연결을 확인하고 다시 시도해 주세요.");
    }
  }, [onRead]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      await load();
      if (!cancelled) setLoading(false);
    })();
    const timer = window.setInterval(() => {
      void load();
    }, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [open, messages.length]);

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    if (body.length > DM_MAX) {
      setError(`쪽지는 ${DM_MAX}자 이하로 적어 주세요.`);
      return;
    }
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/dm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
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
    } catch {
      setError("인터넷 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setSending(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-ink-950/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dm-title"
      onClick={onClose}
    >
      <div
        className="flex h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-ink-100 bg-white shadow-xl sm:h-[min(640px,85vh)] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-ink-100 bg-white px-4 py-3">
          <div className="min-w-0">
            <h2 id="dm-title" className="flex items-center gap-1.5 text-[15px] font-extrabold text-ink-950">
              ✉️ 운영자에게 쪽지
            </h2>
            <p className="mt-0.5 text-[11px] text-ink-500">운영자·도우미가 확인하고 여기로 답장을 보내요.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-md p-1.5 text-ink-500 hover:bg-ink-100 hover:text-ink-900"
            aria-label="쪽지 닫기"
          >
            ✕
          </button>
        </header>

        <div
          ref={scrollRef}
          className="scrollbar-thin flex-1 space-y-3 overflow-y-auto bg-ink-50/50 px-3 py-3 sm:px-4"
          aria-label="쪽지 대화 내역"
        >
          {loading && messages.length === 0 ? (
            <p className="px-2 py-8 text-center text-sm text-ink-400">쪽지를 불러오는 중…</p>
          ) : !enabled ? (
            <div className="mx-auto mt-6 max-w-sm rounded-xl border border-dashed border-ink-200 bg-white p-5 text-center text-[13px] leading-6 text-ink-600">
              쪽지 기능을 준비 중이에요. 곧 운영자와 바로 쪽지를 주고받을 수 있어요.
            </div>
          ) : messages.length === 0 ? (
            <div className="mx-auto mt-6 max-w-sm rounded-xl border border-dashed border-ink-200 bg-white p-5 text-center">
              <p className="text-2xl" aria-hidden="true">
                ✉️
              </p>
              <p className="mt-2 text-[13px] font-bold text-ink-800">아직 주고받은 쪽지가 없어요</p>
              <p className="mt-1 text-[12px] leading-5 text-ink-500">
                운영자에게 궁금한 점, 건의사항, 도움이 필요한 일을 편하게 남겨 보세요.
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const fromOperator = m.sender_role === "admin";
              return (
                <div key={m.id} className={`flex gap-2 ${fromOperator ? "justify-start" : "justify-end"}`}>
                  {fromOperator ? (
                    <div className="shrink-0 self-end">
                      <Avatar
                        emoji={m.sender_avatar_emoji}
                        label={m.sender_name}
                        imageUrl={m.sender_avatar_url}
                        size="sm"
                      />
                    </div>
                  ) : null}
                  <div className={`max-w-[80%] ${fromOperator ? "items-start" : "items-end"} flex flex-col`}>
                    {fromOperator ? (
                      <span className="mb-1 ml-0.5 text-[11px] font-bold text-ink-600">
                        {m.sender_name || "운영자"} <span className="font-medium text-indigo-600">· 운영팀</span>
                      </span>
                    ) : null}
                    <p
                      className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-[13px] leading-6 ${
                        fromOperator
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
          <div className="shrink-0 border-t border-ink-100 bg-white px-3 py-2.5 sm:px-4">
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
                placeholder="운영자에게 보낼 쪽지를 적어 주세요… (Enter 전송 · Shift+Enter 줄바꿈)"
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
                {sending ? "보내는 중…" : "보내기"}
              </button>
            </div>
            <p className="mt-1.5 text-[11px] leading-4 text-ink-400">
              비밀번호·카드번호 같은 개인정보는 적지 마세요. 답장은 이 창에 바로 표시돼요.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
