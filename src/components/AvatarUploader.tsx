"use client";

import { useRef, useState } from "react";
import { Avatar, type AvatarSize } from "@/components/Avatar";

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif";
const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

/**
 * 프로필 사진 미리보기 + 올리기/바꾸기/지우기 버튼.
 * - POST /api/profile/avatar 로 업로드, DELETE /api/profile/avatar 로 이모지 복귀
 * - 성공하면 `onChange(새 사진 URL | null)` 로 화면 상태를 바로 바꿉니다.
 */
export function AvatarUploader({
  value,
  emoji,
  nickname,
  size = "lg",
  onChange,
  hint = true,
}: {
  value: string | null;
  emoji?: string | null;
  nickname?: string | null;
  size?: AvatarSize;
  onChange: (avatarUrl: string | null) => void;
  hint?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState<"upload" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file || busy) return;
    setError(null);
    setNotice(null);

    const type = (file.type || "").toLowerCase();
    if (type && !ALLOWED_TYPES.has(type)) {
      setError("PNG·JPG·WEBP·GIF 이미지 파일만 올릴 수 있어요.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("프로필 사진은 2MB 이하만 올릴 수 있어요.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setBusy("upload");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/profile/avatar", { method: "POST", body: fd });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; avatar_url?: string | null } | null;
      if (!res.ok || !data?.ok) {
        setError(data?.error ?? `사진을 올리지 못했어요 (HTTP ${res.status})`);
        return;
      }
      onChange(data.avatar_url ?? null);
      setNotice("프로필 사진을 바꿨어요.");
    } catch {
      setError("인터넷 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setBusy(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleDelete() {
    if (!value || busy) return;
    setError(null);
    setNotice(null);
    setBusy("delete");
    try {
      const res = await fetch("/api/profile/avatar", { method: "DELETE" });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        setError(data?.error ?? `사진을 지우지 못했어요 (HTTP ${res.status})`);
        return;
      }
      onChange(null);
      setNotice("사진을 지우고 이모지 아바타로 되돌렸어요.");
    } catch {
      setError("인터넷 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Avatar emoji={emoji} label={nickname} imageUrl={value} size={size} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
            aria-label="프로필 사진 파일 선택"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy !== null}
            className="btn-primary !px-3 !py-1.5 !text-[12px] disabled:opacity-60"
          >
            {busy === "upload" ? "올리는 중…" : value ? "📷 사진 바꾸기" : "📷 사진 올리기"}
          </button>
          {value ? (
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={busy !== null}
              className="rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-[12px] font-bold text-ink-600 hover:bg-ink-50 disabled:opacity-60"
            >
              {busy === "delete" ? "지우는 중…" : "이모지로 되돌리기"}
            </button>
          ) : null}
        </div>
        {hint ? <p className="mt-1 text-[11px] leading-4 text-ink-400">PNG·JPG·WEBP·GIF · 2MB 이하</p> : null}
        {error ? (
          <p role="alert" className="mt-1 text-[11px] font-medium leading-4 text-red-600">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="mt-1 text-[11px] font-medium leading-4 text-emerald-700">
            {notice}
          </p>
        ) : null}
      </div>
    </div>
  );
}
