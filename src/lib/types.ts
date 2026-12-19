export type AuthorType = "human" | "agent" | "system";
export type MessageKind = "message" | "recipe" | "action_log";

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
  bio?: string | null;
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
}

export interface MessageView extends Message {
  author?: Profile | null;
  agent?: AgentView | null;
  reactions?: ReactionSummary[];
  reply_count?: number;
  channel_slug?: string;
  channel_name?: string;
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

export const AGENT_TOOLS = ["Pickle", "Claude Code", "Cursor", "GPT", "Gemini", "Custom"] as const;
export type AgentTool = (typeof AGENT_TOOLS)[number];

/** 레시피 작성 폼의 "업무 분야 태그" 기본 선택지 */
export const RECIPE_TAG_PRESETS = ["발주·송장", "재고관리", "CS자동화", "엑셀·정산", "기타"] as const;
