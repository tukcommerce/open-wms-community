"use client";

import { useState } from "react";

/**
 * ✅ 이 방법으로 해결됐어요! — #도와주세요 질문글의 도움 된 답변 채택.
 * 질문한 사람·🛡️ 도우미·👑 운영자만 누를 수 있습니다. 답변 작성자 +40점 & 해결사 +1.
 */
export function SolveButton({
  messageId,
  initialSolved = false,
  canAdopt = false,
  loggedIn = false,
  loginHref = "/login?next=%2Fchat",
  onSolved,
  className = "",
}: {
  messageId: string;
  initialSolved?: boolean;
  canAdopt?: boolean;
  loggedIn?: boolean;
  loginHref?: string;
  onSolved?: () => void;
  className?: string;
}) {
  const [solved, setSolved] = useState(initialSolved);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function handleClick() {
    if (busy || solved) return;
    if (!loggedIn) {
      window.location.href = loginHref;
      return;
    }
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch(`/api/messages/${messageId}/solve`, { method: "POST" });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string; already?: boolean }
        | null;
      if (res.status === 401) {
        window.location.href = loginHref;
        return;
      }
      if (!res.ok || !data?.ok) {
        setNote(data?.error ?? "잠시 뒤 다시 눌러 주세요.");
        return;
      }
      setSolved(true);
      setNote(data.already ? "이미 채택된 답변이에요." : "채택 완료! 답변자에게 +40점이 갔어요 🎉");
      onSolved?.();
    } catch {
      setNote("인터넷 연결을 확인하고 다시 눌러 주세요.");
    } finally {
      setBusy(false);
    }
  }

  if (solved) {
    return (
      <span className={`chip bg-emerald-100 text-emerald-700 ${className}`}>✅ 해결된 답변</span>
    );
  }

  if (!canAdopt) return null;

  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={busy}
        className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-100"
      >
        {busy ? "채택 중…" : "✅ 이 방법으로 해결됐어요!"}
      </button>
      {note ? (
        <span className="text-[11px] font-medium text-ink-500" role="status">
          {note}
        </span>
      ) : null}
    </span>
  );
}
