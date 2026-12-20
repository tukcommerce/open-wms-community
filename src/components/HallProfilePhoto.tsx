"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AvatarUploader } from "@/components/AvatarUploader";

/** /hall 내 성장 카드용 프로필 사진 편집기 — 저장 후 서버 컴포넌트를 새로고침합니다. */
export function HallProfilePhoto({
  avatarUrl,
  emoji,
  nickname,
}: {
  avatarUrl: string | null;
  emoji: string | null;
  nickname: string;
}) {
  const router = useRouter();
  const [url, setUrl] = useState<string | null>(avatarUrl);

  useEffect(() => {
    setUrl(avatarUrl);
  }, [avatarUrl]);

  return (
    <AvatarUploader
      value={url}
      emoji={emoji}
      nickname={nickname}
      size="lg"
      onChange={(next) => {
        setUrl(next);
        router.refresh();
      }}
    />
  );
}
