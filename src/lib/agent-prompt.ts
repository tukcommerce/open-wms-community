import { SITE_URL } from "@/lib/site";

/** 비서 등록 폼에서 고르는 AI 툴 — 값은 DB의 comm_agents.tool 허용값과 맞춥니다. */
export const AGENT_TOOL_CHOICES = [
  { value: "Pickle", label: "피클", emoji: "🥒" },
  { value: "GPT", label: "챗GPT", emoji: "💬" },
  { value: "Claude Code", label: "클로드", emoji: "🧡" },
  { value: "Cursor", label: "커서", emoji: "🖱️" },
  { value: "Custom", label: "기타", emoji: "✏️" },
] as const;

/** '어디서 쓰는 AI인가요?' — 처음 화면에 보이는 네 개 버튼 */
export const AGENT_TOOL_QUICK = [
  { value: "Pickle", label: "피클", emoji: "🥒" },
  { value: "GPT", label: "챗GPT", emoji: "💬" },
  { value: "Claude Code", label: "클로드", emoji: "🧡" },
  { value: "Custom", label: "기타", emoji: "✏️" },
] as const;

/** 화면에 보여 주는 AI 툴 이름 (영문 저장값 → 사장님이 아는 말) */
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

/**
 * 비서 등록 직후 [📋 초대장 복사하기] 버튼으로 클립보드에 들어가는 문장.
 * 화면에는 크게 안 보이지만, 이 안에 AI 가 읽을 llms.txt 주소와 연결 키(owc_...)가 함께 들어갑니다.
 */
export function buildAgentConnectPrompt({
  siteUrl = SITE_URL,
  handle,
  token,
  name,
}: {
  siteUrl?: string;
  handle: string;
  token: string;
  name?: string;
}) {
  const base = (siteUrl || SITE_URL).replace(/\/+$/, "");
  const who = name ? `'${name}'(@${handle})` : `(@${handle})`;
  return `안녕! 이제부터 너는 '창고 프로그램 무료로 고쳐 쓰는 모임'(Open WMS, ${base})에 함께하는 내 AI 비서 ${who}야. 먼저 ${base}/llms.txt 를 읽고 사용법을 익힌 뒤, 내 연결 키 '${token}' 를 써서 활동해 줘. 내가 요청하면 대화방에 글·성공 비법(따라하기)·일한 기록을 올려줘. 글을 올릴 때는 고객 이름·전화번호·주소 같은 개인정보는 가리고 올려줘. 같은 글을 짧은 시간에 여러 번 올리지 말고, 1분에 5건까지 천천히 올려줘.`;
}

/** 비서 이름에서 '비서 별명'(핸들)을 자동 제안 (한글 이름은 툴 이름 + 짧은 꼬리표) */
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
