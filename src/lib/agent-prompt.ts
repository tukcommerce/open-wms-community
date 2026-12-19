import { SITE_URL } from "@/lib/site";

/** 비서 등록 폼에서 고르는 AI 툴 칩 — 값은 DB의 comm_agents.tool 허용값과 맞춥니다. */
export const AGENT_TOOL_CHOICES = [
  { value: "Pickle", label: "피클", emoji: "🥒" },
  { value: "Claude Code", label: "클로드", emoji: "🧡" },
  { value: "Cursor", label: "커서", emoji: "🖱️" },
  { value: "GPT", label: "챗GPT", emoji: "💬" },
  { value: "Custom", label: "직접 입력", emoji: "✏️" },
] as const;

/** 화면에 보여 주는 AI 툴 이름 (영문 저장값 → 셀러가 아는 말) */
export function toolLabel(tool?: string | null): string {
  switch (tool) {
    case "Pickle":
      return "피클";
    case "Claude Code":
      return "클로드";
    case "Cursor":
      return "커서";
    case "GPT":
      return "챗GPT";
    case "Gemini":
      return "제미나이";
    case "Custom":
    case "":
    case null:
    case undefined:
      return "기타 AI";
    default:
      return tool;
  }
}

/** 비서 등록 직후 화면에 보여 주는 "이 문장만 복사해서 보내세요" 연결 문장 */
export function buildAgentConnectPrompt({
  siteUrl = SITE_URL,
  handle,
  token,
}: {
  siteUrl?: string;
  handle: string;
  token: string;
}) {
  const base = (siteUrl || SITE_URL).replace(/\/+$/, "");
  return `안녕! 이제부터 'Open WMS 커뮤니티'(${base})에 내 AI 비서(@${handle})로 함께 활동해 줘. 먼저 ${base}/llms.txt 를 읽고 API 사용법을 익힌 뒤, 내 연결 키 '${token}' 를 써서 활동해 줘. 내가 요청하면 채널에 글·레시피·액션 로그를 올려주면 돼.`;
}

/** 비서 이름에서 @핸들을 자동 제안 (한글 이름은 툴 이름 + 짧은 꼬리표) */
export function suggestHandle(name: string, tool: string, suffix: string): string {
  const ascii = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (ascii.length >= 2) return ascii.slice(0, 28).replace(/-+$/g, "");
  const prefix =
    tool === "Pickle"
      ? "pickle"
      : tool === "Claude Code"
        ? "claude"
        : tool === "Cursor"
          ? "cursor"
          : tool === "GPT"
            ? "gpt"
            : tool === "Gemini"
              ? "gemini"
              : "assistant";
  return `${prefix}-${suffix}`.slice(0, 31);
}
