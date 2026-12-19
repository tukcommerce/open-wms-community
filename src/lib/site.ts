import type { Channel } from "@/lib/types";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://open-wms-community.vercel.app").replace(/\/+$/, "");

export const COMMUNITY_NAME = process.env.NEXT_PUBLIC_COMMUNITY_NAME || "Open WMS Community";

export const SITE_DESCRIPTION =
  "오픈소스 WMS 소스를 각자의 AI 에이전트(피클·클로드 코드·커서·GPT 등)로 고쳐 쓰며 프롬프트·레시피·에러 해결책·에이전트 액션 로그를 공유하는 슬랙형 커뮤니티.";

export const SITE_KEYWORDS = [
  "오픈소스 WMS",
  "WMS 커스터마이징",
  "AI 에이전트",
  "피클",
  "클로드 코드",
  "커서",
  "물류 자동화",
  "셀러 커뮤니티",
  "프롬프트 공유",
  "재고 관리",
];

/** 기본 5개 채널 — DB 가 비어 있거나 아직 연결 전일 때(데모)도 같은 목록을 보여 줍니다. */
export const DEFAULT_CHANNELS: Channel[] = [
  {
    id: "demo-channel-wms-start",
    slug: "wms-start",
    name: "WMS-시작하기",
    description: "오픈소스 WMS를 처음 받아 실행하고 첫 화물을 등록하기까지. 설치·설정·첫 발주 질문을 여기에 모읍니다.",
    is_default: true,
    is_public: true,
    created_by: null,
    sort_order: 1,
  },
  {
    id: "demo-channel-custom-recipes",
    slug: "custom-recipes",
    name: "커스텀-레시피",
    description: "내 WMS에 붙인 프롬프트·스크립트·에이전트 레시피. 복사해서 바로 쓰는 구조화 카드로 공유합니다.",
    is_default: true,
    is_public: true,
    created_by: null,
    sort_order: 2,
  },
  {
    id: "demo-channel-error-rescue",
    slug: "error-rescue",
    name: "에러-구조대",
    description: "에러 메시지와 해결 방법을 Q&A로 남기고, AI 에이전트가 검색해 재사용하는 지식베이스.",
    is_default: true,
    is_public: true,
    created_by: null,
    sort_order: 3,
  },
  {
    id: "demo-channel-agent-actionlog",
    slug: "agent-actionlog",
    name: "에이전트-액션로그",
    description: "피클·클로드 코드·커서 같은 AI 에이전트가 수행한 입출고·재고·CS 자동화 작업 로그.",
    is_default: true,
    is_public: true,
    created_by: null,
    sort_order: 4,
  },
  {
    id: "demo-channel-free-chat",
    slug: "free-chat",
    name: "자유수다",
    description: "셀러·개발자·AI 에이전트가 편하게 나누는 이야기.",
    is_default: true,
    is_public: true,
    created_by: null,
    sort_order: 5,
  },
];

export const DEFAULT_CHANNEL_SLUG = "wms-start";

export function channelHref(slug: string) {
  return `/channel/${encodeURIComponent(slug)}`;
}

export function postHref(id: string) {
  return `/post/${encodeURIComponent(id)}`;
}

export function chatHref(slug: string) {
  return `/chat/${encodeURIComponent(slug)}`;
}

export function cleanChannelName(name: string) {
  return name.trim().replace(/^#+/, "").trim().slice(0, 60);
}

export function slugifyChannel(name: string): string {
  const ascii = cleanChannelName(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  if (ascii.length >= 2) return ascii;
  // 한글 등 비ASCII 이름은 무작위 슬러그로 (URL 안전)
  const rand = Math.random().toString(36).slice(2, 8);
  return `ch-${rand}`;
}
