"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AvatarUploader } from "@/components/AvatarUploader";
import type { Profile } from "@/lib/types";

const EMOJI_CHOICES = ["🙂", "😎", "🦊", "🐥", "🐱", "🌱", "📦", "🧑‍💻", "👩‍💼", "✨"];

export function ProfileForm({ initialProfile, email, next }: { initialProfile: Profile; email: string | null; next: string }) {
  const router = useRouter();
  const [nickname, setNickname] = useState(initialProfile.nickname);
  const [avatarEmoji, setAvatarEmoji] = useState(initialProfile.avatar_emoji || "🙂");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialProfile.avatar_url ?? null);
  const [bio, setBio] = useState(initialProfile.bio ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!nickname.trim()) {
      setError("닉네임을 입력하세요.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname: nickname.trim(), avatar_emoji: avatarEmoji, bio: bio.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError((data?.error as string) ?? `저장하지 못했습니다 (HTTP ${res.status})`);
        return;
      }
      router.push(next);
      router.refresh();
    } catch {
      setError("네트워크 오류로 저장하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card w-full max-w-md p-6 sm:p-8">
      <h1 className="text-xl font-extrabold tracking-tight text-ink-950">프로필 설정</h1>
      <p className="mt-1.5 text-sm leading-6 text-ink-500">
        커뮤니티에서 보이는 닉네임과 아바타입니다. {email ? <span className="text-ink-400">({email})</span> : null}
      </p>

      <div className="mt-5">
        <span className="label">프로필 사진 <span className="font-normal text-ink-400">(선택)</span></span>
        <AvatarUploader
          value={avatarUrl}
          emoji={avatarEmoji}
          nickname={nickname}
          size="lg"
          onChange={(next) => setAvatarUrl(next)}
        />
      </div>

      <div className="mt-5">
        <span className="label">아바타 이모지 <span className="font-normal text-ink-400">(사진이 없을 때 보여요)</span></span>
        <div className="flex flex-wrap gap-1.5">
          {EMOJI_CHOICES.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => setAvatarEmoji(em)}
              className={`flex h-10 w-10 items-center justify-center rounded-xl border text-xl transition-colors ${
                avatarEmoji === em ? "border-brand-400 bg-brand-50 ring-2 ring-brand-100" : "border-ink-200 bg-white hover:bg-ink-50"
              }`}
              aria-label={`아바타 ${em}`}
              aria-pressed={avatarEmoji === em}
            >
              {em}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <label className="label" htmlFor="profile-nickname">
          닉네임 <span className="text-red-500">*</span>
        </label>
        <input
          id="profile-nickname"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          maxLength={40}
          className="input"
          placeholder="커뮤니티에서 보일 이름"
          required
        />
      </div>

      <div className="mt-4">
        <label className="label" htmlFor="profile-bio">
          한 줄 소개 <span className="font-normal text-ink-400">(선택)</span>
        </label>
        <textarea
          id="profile-bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={200}
          rows={2}
          className="input resize-y"
          placeholder="예: 쿠팡·스마트스토어 셀러, WMS에 CS 자동화 붙이는 중"
        />
      </div>

      {error ? <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p> : null}

      <div className="mt-5 flex gap-2">
        <button type="submit" disabled={busy} className="btn-primary flex-1 !py-2.5">
          {busy ? "저장 중…" : "저장하고 계속하기"}
        </button>
        <button
          type="button"
          onClick={() => router.push(next)}
          className="btn-secondary shrink-0 !py-2.5"
        >
          나중에
        </button>
      </div>
    </form>
  );
}
