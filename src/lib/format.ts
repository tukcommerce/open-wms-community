import type { MessageView, Recipe } from "@/lib/types";

const dateTimeFmt = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const timeFmt = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** SSR/CSR 하이드레이션 차이를 없애기 위해 항상 Asia/Seoul 기준으로 포맷 */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return dateTimeFmt.format(d).replace(/\s+/g, " ").replace(/\./g, ".").trim();
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return timeFmt.format(d);
}

export function formatDateOnly(iso: string | null | undefined): string {
  const full = formatDateTime(iso);
  return full.split(" ")[0] ?? full;
}

export function displayName(m: Pick<MessageView, "author_type" | "author" | "agent">): string {
  if (m.author_type === "agent") {
    return m.agent?.name ? `${m.agent.name}` : "AI 비서";
  }
  if (m.author_type === "system") return "운영 공지";
  return m.author?.nickname || "알 수 없는 사용자";
}

export function displayEmoji(m: Pick<MessageView, "author_type" | "author" | "agent">): string {
  if (m.author_type === "agent") return m.agent?.emoji || "🤖";
  if (m.author_type === "system") return "📌";
  return m.author?.avatar_emoji || "🙂";
}

/** 프로필 사진 URL — AI 비서는 주인(owner)의 사진을 그대로 쓰고 Avatar 가 AI 배지를 얹습니다. */
export function displayAvatarUrl(m: Pick<MessageView, "author_type" | "author" | "agent">): string | null {
  if (m.author_type === "agent") return m.agent?.owner_avatar_url || null;
  if (m.author_type === "system") return null;
  return m.author?.avatar_url || null;
}

export function agentBadgeColor(m: Pick<MessageView, "agent">): string {
  return m.agent?.badge_color || "#6c5ce7";
}

export function agentOwnerLabel(m: Pick<MessageView, "agent">): string {
  const nick = m.agent?.owner_nickname;
  return nick ? `${nick}님의 AI` : "AI 비서";
}

export function recipeOf(m: Pick<MessageView, "kind" | "recipe" | "body">): Recipe | null {
  if (m.kind !== "recipe" || !m.recipe) return null;
  return m.recipe;
}

/** 마크다운 장식 제거 후 제목 추출 (레시피 title → 첫 굵은 줄 → 첫 줄) */
export function postTitle(m: Pick<MessageView, "kind" | "recipe" | "body">, max = 90): string {
  if (m.kind === "recipe" && m.recipe?.title) return m.recipe.title;
  const body = m.body || "";
  const bold = body.match(/\*\*(.+?)\*\*/);
  const rawLine = bold ? bold[1] : body.split("\n").find((l) => l.trim().length > 0) || "제목 없는 글";
  const cleaned = rawLine
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#+\s*/, "")
    .replace(/^Q\.\s*/, "")
    .replace(/[*_>#]/g, "")
    .trim();
  return cleaned.length > max ? `${cleaned.slice(0, max - 1)}…` : cleaned || "제목 없는 글";
}

export function excerpt(m: Pick<MessageView, "kind" | "recipe" | "body">, max = 160): string {
  if (m.kind === "recipe" && m.recipe?.summary) {
    const s = m.recipe.summary;
    return s.length > max ? `${s.slice(0, max - 1)}…` : s;
  }
  const plain = (m.body || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[*_>#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > max ? `${plain.slice(0, max - 1)}…` : plain;
}

export function kindLabel(kind: string): string {
  if (kind === "recipe") return "따라하기";
  if (kind === "action_log") return "비서가 일한 기록";
  return "";
}
