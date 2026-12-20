"use client";

import { useState } from "react";

/**
 * 🙌 나도 따라 해서 성공했어요! — 비법 카드마다 1인 1회.
 * 누르면 원작자 +50점 & 도운 사장님 수 +1, 누른 사람 +20점 & 아낀 시간 +15분.
 */
export function SuccessButton({
  targetKey,
  messageId,
  initialCount = 0,
  initialDone = false,
  loggedIn = false,
  loginHref = "/login?next=%2Frecipes",
  className = "",
}: {
  targetKey: string;
  messageId?: string | null;
  initialCount?: number;
  initialDone?: boolean;
  loggedIn?: boolean;
  loginHref?: string;
  className?: string;
}) {
  const [count, setCount] = useState(initialCount);
  const [done, setDone] = useState(initialDone);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function handleClick() {
    if (busy) return;
    if (!loggedIn) {
      window.location.href = loginHref;
      return;
    }
    if (done) {
      setNote("이미 눌렀어요! 한 비법에 한 번만 누를 수 있어요.");
      return;
    }
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/recipes/success", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(messageId ? { message_id: messageId } : { target_key: targetKey }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string; already?: boolean; count?: number }
        | null;
      if (res.status === 401) {
        window.location.href = loginHref;
        return;
      }
      if (!res.ok || !data?.ok) {
        setNote(data?.error ?? "잠시 뒤 다시 눌러 주세요.");
        return;
      }
      setDone(true);
      if (!data.already) setCount((c) => Math.max(c + 1, data.count ?? 0));
      setNote(
        data.already
          ? "이미 눌렀어요!"
          : "고마워요! +20점 · 아낀 시간 15분이 쌓였어요 🎉",
      );
    } catch {
      setNote("인터넷 연결을 확인하고 다시 눌러 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={busy}
        aria-pressed={done}
        className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-[15px] font-extrabold transition-colors ${
          done
            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
            : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
        }`}
      >
        <span>{done ? "✅ 성공했어요!" : "🙌 나도 따라 해서 성공했어요!"}</span>
        {count > 0 ? (
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold ${
              done ? "bg-emerald-100 text-emerald-700" : "bg-amber-200 text-amber-900"
            }`}
          >
            {count}명
          </span>
        ) : null}
      </button>
      {note ? (
        <p className="mt-1.5 text-center text-xs font-medium text-ink-500" role="status">
          {note}
        </p>
      ) : null}
    </div>
  );
}
