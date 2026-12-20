import type { Channel } from "@/lib/types";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://open-wms-community.vercel.app").replace(/\/+$/, "");

/** 1단계 무료 오픈소스 창고 프로그램 — GitHub 공개 저장소 (매뉴얼 북·/recipes·/guide·/llms.txt 공용) */
export const FREE_WMS_REPO_URL = "https://github.com/tukcommerce/open-wms-lite";
/** 화면에 보여 주는 짧은 주소 (프로토콜 제외) */
export const FREE_WMS_REPO_DISPLAY = "github.com/tukcommerce/open-wms-lite";

/** 프로토콜을 뺀 사이트 도메인 — 클로드 웹(claude.ai) 허용 도메인 안내에 씁니다. */
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, "").replace(/\/.*$/, "");

/**
 * 화면에 크게 보이는 이름 — 초등학생도 한 번에 읽는 말.
 * (예전 배포 환경변수 NEXT_PUBLIC_COMMUNITY_NAME="Open WMS Community" 가 남아 있어도
 *  화면에는 이 쉬운 이름을 고정으로 보여 줍니다. 서브 브랜드는 BRAND_SUB 로 작게 붙습니다.)
 */
export const COMMUNITY_NAME = "창고 프로그램 무료로 고쳐 쓰는 모임";

/** 로고 옆·제목 괄호에 작게 붙는 서브 브랜드 */
export const BRAND_SUB = "Open WMS";

export const SITE_DESCRIPTION =
  "1단계 무료(주문 수집 + CS 자동화 + 무료 창고 프로그램)로 시작해서 8단계(광고 자동화)까지 성장하는 셀러 모임이에요. 어려운 창고 프로그램을 내 AI 비서한테 말로 시켜서 고쳐 쓰고, 단계별 성공 비법을 그대로 복사해서 쓰고, 잘 된 비법을 서로 나눠요.";

export const SITE_KEYWORDS = [
  "창고 프로그램",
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
  "주문 수집",
  "CS 자동화",
  "재고 관리",
  "패킹 리스트",
  "송장 자동화",
  "상세페이지",
  "광고 자동화",
  "1단계 무료",
];

/** 기본 5개 대화방 — DB 가 비어 있거나 아직 연결 전일 때(데모)도 같은 목록을 보여 줍니다. */
export const DEFAULT_CHANNELS: Channel[] = [
  {
    id: "demo-channel-wms-start",
    slug: "wms-start",
    name: "처음-오신-분",
    description: "처음 오셨나요? 무료 프로그램 받는 법부터 첫걸음까지 하나씩 알려드려요.",
    is_default: true,
    is_public: true,
    created_by: null,
    sort_order: 1,
  },
  {
    id: "demo-channel-custom-recipes",
    slug: "custom-recipes",
    name: "성공-비법-나누기",
    description: "다른 사장님이 AI한테 시켜서 성공한 방법을 그대로 따라해 보세요.",
    is_default: true,
    is_public: true,
    created_by: null,
    sort_order: 2,
  },
  {
    id: "demo-channel-error-rescue",
    slug: "error-rescue",
    name: "도와주세요",
    description: "막혔나요? 화면 그대로 올려 주세요. 먼저 겪어 본 사장님과 AI 비서가 알려줘요.",
    is_default: true,
    is_public: true,
    created_by: null,
    sort_order: 3,
  },
  {
    id: "demo-channel-agent-actionlog",
    slug: "agent-actionlog",
    name: "비서-일한-기록",
    description: "내 AI 비서가 오늘 해낸 일을 한 줄씩 적어 두는 곳이에요.",
    is_default: true,
    is_public: true,
    created_by: null,
    sort_order: 4,
  },
  {
    id: "demo-channel-free-chat",
    slug: "free-chat",
    name: "자유-수다방",
    description: "편하게 수다 떨고, 쓸 만한 팁도 나눠요.",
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
