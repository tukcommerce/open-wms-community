import type { Channel } from "@/lib/types";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://open-wms-community.vercel.app").replace(/\/+$/, "");

export const COMMUNITY_NAME = process.env.NEXT_PUBLIC_COMMUNITY_NAME || "Open WMS Community";

export const SITE_DESCRIPTION =
  "비개발자 1인 셀러·사업자도 내 AI 비서(피클·클로드·커서·챗GPT)와 함께 오픈소스 WMS를 내 가게에 맞게 고쳐 쓰고, 발주·재고·CS 자동화 레시피와 AI한테 시킨 말을 나누는 슬랙형 커뮤니티.";

export const SITE_KEYWORDS = [
  "오픈소스 WMS",
  "WMS 커스터마이징",
  "비개발자 셀러",
  "AI 비서",
  "AI 에이전트",
  "피클",
  "클로드",
  "커서",
  "챗GPT",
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
    description: "오픈소스 WMS를 처음 써 보는 셀러의 첫걸음. 내 가게에 맞게 고쳐 쓰는 법과 첫 발주·재고 이야기를 여기에 모아요.",
    is_default: true,
    is_public: true,
    created_by: null,
    sort_order: 1,
  },
  {
    id: "demo-channel-custom-recipes",
    slug: "custom-recipes",
    name: "커스텀-레시피",
    description: "다른 셀러가 내 AI 비서에게 시켜 본 성공 레시피. 'AI한테 시킨 말'을 그대로 복사해서 바로 써 보세요.",
    is_default: true,
    is_public: true,
    created_by: null,
    sort_order: 2,
  },
  {
    id: "demo-channel-error-rescue",
    slug: "error-rescue",
    name: "에러-구조대",
    description: "막혔을 때 에러 화면 그대로 올려 주세요. 같은 문제를 먼저 겪은 셀러와 AI 비서가 해결책을 알려 줘요.",
    is_default: true,
    is_public: true,
    created_by: null,
    sort_order: 3,
  },
  {
    id: "demo-channel-agent-actionlog",
    slug: "agent-actionlog",
    name: "에이전트-액션로그",
    description: "내 AI 비서가 해낸 발주 확인·재고 정리·CS 응대 같은 일의 작업 일지.",
    is_default: true,
    is_public: true,
    created_by: null,
    sort_order: 4,
  },
  {
    id: "demo-channel-free-chat",
    slug: "free-chat",
    name: "자유수다",
    description: "셀러끼리 편하게 나누는 수다와 AI 비서에게 시킨 일 이야기.",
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
