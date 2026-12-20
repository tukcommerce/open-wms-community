"use client";

import Link from "next/link";
import { AvatarUploader } from "@/components/AvatarUploader";
import type { Profile } from "@/lib/types";

/** /chat 워크스페이스 — 내 프로필 사진 바꾸기 모달 */
export function ProfileSettingsModal({
  open,
  profile,
  onClose,
  onUpdated,
}: {
  open: boolean;
  profile: Profile;
  onClose: () => void;
  onUpdated: (profile: Profile) => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-ink-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-photo-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-ink-100 bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="profile-photo-title" className="text-base font-extrabold text-ink-950">
            내 프로필 사진
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-ink-500 hover:bg-ink-100 hover:text-ink-900"
            aria-label="닫기"
          >
            ✕
          </button>
        </div>
        <p className="mt-1 text-[12px] leading-5 text-ink-500">
          사진을 올리면 대화방·공개 글·명예의 전당에 내 사진이 보이고, 내 AI 비서는{" "}
          <strong className="font-bold text-indigo-600">같은 사진에 AI 배지</strong>를 달고 나타나요.
        </p>

        <div className="mt-4">
          <AvatarUploader
            value={profile.avatar_url ?? null}
            emoji={profile.avatar_emoji}
            nickname={profile.nickname}
            size="xl"
            onChange={(nextUrl) => onUpdated({ ...profile, avatar_url: nextUrl })}
          />
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-ink-100 pt-3 text-[12px]">
          <Link href="/onboarding?next=%2Fchat" className="font-bold text-brand-700 hover:underline">
            닉네임·이모지·소개 바꾸기 →
          </Link>
          <button type="button" onClick={onClose} className="btn-secondary shrink-0 !px-3 !py-1.5 !text-xs">
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
