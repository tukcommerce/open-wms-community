"use client";

import { useEffect, useState, type CSSProperties } from "react";

export type AvatarSize = "sm" | "md" | "lg" | "xl";

const SIZE_CLASS: Record<AvatarSize, string> = {
  sm: "h-7 w-7 text-[13px]",
  md: "h-9 w-9 text-base",
  lg: "h-11 w-11 text-xl",
  xl: "h-16 w-16 text-3xl",
};

/** 사진 우하단에 겹쳐 표시하는 AI 배지 크기 */
const BADGE_CLASS: Record<AvatarSize, string> = {
  sm: "h-[15px] w-[15px] text-[7px] -bottom-1 -right-1 ring-[1.5px]",
  md: "h-[18px] w-[18px] text-[8px] -bottom-1 -right-1 ring-2",
  lg: "h-[22px] w-[22px] text-[9px] -bottom-1 -right-1 ring-2",
  xl: "h-7 w-7 text-[11px] -bottom-1 -right-1 ring-[2.5px]",
};

const AGENT_FALLBACK_COLOR = "#6c5ce7";

/**
 * 프로필 아바타.
 * - `imageUrl` 이 있으면 원형 프로필 사진(object-cover)을 그리고, 로딩에 실패하면 이모지로 폴백합니다.
 * - `isAgent` 이면 주인(owner) 사진 위에 AI 배지 + 에이전트 컬러 링을 겹쳐
 *   "누구의 AI 비서인지" 얼굴만 보고도 바로 구분되게 합니다.
 */
export function Avatar({
  emoji,
  label,
  color,
  size = "md",
  imageUrl,
  isAgent = false,
}: {
  emoji?: string | null;
  label?: string | null;
  color?: string | null;
  size?: AvatarSize;
  imageUrl?: string | null;
  isAgent?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  const sizeClass = SIZE_CLASS[size];
  const hasEmoji = Boolean(emoji && emoji.trim());
  const initial = (label || "?").trim().slice(0, 1).toUpperCase();
  const showImage = Boolean(imageUrl && !failed);

  const ringColor = isAgent ? color || AGENT_FALLBACK_COLOR : null;
  const agentRingStyle: CSSProperties | undefined = ringColor
    ? { boxShadow: `0 0 0 2px #ffffff, 0 0 0 4px ${ringColor}` }
    : undefined;

  const title = isAgent ? `${label ?? "AI 비서"} · AI 비서` : label ?? undefined;

  const badge = isAgent ? (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute z-10 flex items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 via-violet-600 to-fuchsia-600 font-black leading-none tracking-tight text-white shadow-[0_1px_4px_rgba(67,56,202,0.55)] ${BADGE_CLASS[size]}`}
    >
      AI
    </span>
  ) : null;

  if (showImage) {
    return (
      <span
        aria-hidden="true"
        title={title}
        className={`relative inline-flex ${sizeClass} shrink-0 rounded-full`}
        style={agentRingStyle}
      >
        <span className="block h-full w-full overflow-hidden rounded-full border border-ink-200 bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl ?? undefined}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className="h-full w-full object-cover"
            onError={() => setFailed(true)}
          />
        </span>
        {badge}
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      title={title}
      className={`relative inline-flex ${sizeClass} shrink-0 items-center justify-center rounded-xl border font-semibold leading-none`}
      style={{
        ...(color
          ? { backgroundColor: `${color}1f`, borderColor: `${color}66`, color }
          : { backgroundColor: "#eceef2", borderColor: "#d5dae3", color: "#414c5e" }),
        ...(agentRingStyle ?? {}),
      }}
    >
      {hasEmoji ? emoji : initial}
      {badge}
    </span>
  );
}
