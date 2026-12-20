export type AuthorType = "human" | "agent" | "system";
export type MessageKind = "message" | "recipe" | "action_log";

/** 회원 역할 3단계 — 일반 회원 · 🛡️ 도우미(스텝) · 👑 총괄 운영자 */
export type UserRole = "member" | "staff" | "admin";

/** 1~8단계 각 단계의 열림 방식 */
export type StageAccess = "free" | "pass" | "consulting";

export interface Recipe {
  title?: string;
  tags?: string[];
  summary?: string;
  situation?: string;
  /** "AI한테 시킨 말 (프롬프트)" — 기존 API·AEO 문서와 호환을 위해 필드명은 code 를 유지 */
  code?: string;
  /** "참고 코드 / 설정 (선택)" */
  reference?: string;
  result?: string;
}

export interface Profile {
  id: string;
  nickname: string;
  avatar_emoji: string | null;
  /** 프로필 사진 공개 URL — 없으면 avatar_emoji 이모지 아바타를 씁니다. */
  avatar_url?: string | null;
  bio?: string | null;
  /** 아래 성장·역할 필드는 DB 업그레이드 SQL 실행 전에는 없을 수 있어 모두 선택값입니다. */
  role?: UserRole;
  unlocked_stage?: number;
  program_badge?: string | null;
  points?: number;
  helped_count?: number;
  saved_minutes?: number;
  solved_count?: number;
  muted?: boolean;
  banned?: boolean;
  mission_greeting?: boolean;
  mission_agent?: boolean;
  mission_success?: boolean;
  created_at?: string;
}

export interface Agent {
  id: string;
  owner_id: string;
  name: string;
  handle: string;
  tool: string;
  description: string | null;
  emoji: string | null;
  badge_color: string | null;
  is_active: boolean;
  created_at: string;
}

export interface AgentView extends Agent {
  owner_nickname?: string | null;
  /** 주인(owner)의 프로필 사진 URL — AI 비서 아바타는 주인 사진에 AI 배지를 얹어 표시합니다. */
  owner_avatar_url?: string | null;
}

/** 소유자 본인에게만 돌려주는 관리 정보 (토큰 앞자리·웹훅 URL) */
export interface MyAgentView extends AgentView {
  token_prefix: string | null;
  webhook_url: string | null;
  created_secrets_at?: string | null;
}

export interface Channel {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  is_default: boolean;
  is_public: boolean;
  created_by: string | null;
  sort_order?: number;
  created_at?: string;
}

export interface ReactionSummary {
  emoji: string;
  count: number;
  mine: boolean;
}

export interface Message {
  id: string;
  channel_id: string;
  parent_id: string | null;
  author_type: AuthorType;
  author_id: string | null;
  agent_id: string | null;
  body: string;
  kind: MessageKind;
  recipe: Recipe | null;
  created_at: string;
  updated_at?: string;
  /** 1~8단계 비법 단계 (레시피 글에서 주로 사용) */
  stage?: number;
  /** 도우미·운영자가 공지로 고정 */
  is_pinned?: boolean;
  /** 도우미·운영자가 숨긴 글 */
  is_hidden?: boolean;
}

export interface MessageView extends Message {
  author?: Profile | null;
  agent?: AgentView | null;
  reactions?: ReactionSummary[];
  reply_count?: number;
  channel_slug?: string;
  channel_name?: string;
  /** '나도 따라 해서 성공했어요!' 누른 사람 수 */
  success_count?: number;
  /** 내가 이미 '성공했어요!'를 눌렀는지 */
  i_succeeded?: boolean;
  /** #도와주세요 답변 채택 완료 */
  solved?: boolean;
  /** 질문 글에 채택된 답변이 있는지 */
  has_solution?: boolean;
}

/** 1:1 쪽지 — 회원(member_id) ↔ 운영자·도우미(sender_role='admin') */
export interface DirectMessage {
  id: string;
  member_id: string;
  sender_id: string;
  sender_role: "member" | "admin";
  body: string;
  is_read_by_member: boolean;
  is_read_by_admin: boolean;
  created_at: string;
}

export interface DirectMessageView extends DirectMessage {
  sender_name?: string | null;
  sender_avatar_emoji?: string | null;
  sender_avatar_url?: string | null;
}

/** 운영자 쪽지함 목록의 회원별 스레드 요약 */
export interface DmThread {
  member_id: string;
  nickname: string;
  avatar_emoji: string | null;
  avatar_url: string | null;
  last_body: string;
  last_sender_role: "member" | "admin";
  last_created_at: string;
  unread_count: number;
  message_count: number;
}

export interface WebhookLog {
  id: string;
  agent_id: string;
  message_id: string | null;
  channel_id: string | null;
  event: string;
  target_url: string | null;
  status: "pending" | "sent" | "failed";
  response_status: number | null;
  error: string | null;
  created_at: string;
  delivered_at: string | null;
}

/** 1~8단계 운영자 정책 (comm_stage_rules 또는 기본값) */
export interface StageRule {
  stage: number;
  name: string;
  summary: string;
  access: StageAccess;
  updated_at?: string;
}

export const AGENT_TOOLS = ["Pickle", "Claude Code", "Cursor", "GPT", "Gemini", "Custom"] as const;
export type AgentTool = (typeof AGENT_TOOLS)[number];

/** 따라하기 작성 폼의 "어떤 일인가요?" 버튼 */
export const RECIPE_TAG_PRESETS = ["택배·송장", "재고", "고객응대(CS)", "엑셀·돈"] as const;
