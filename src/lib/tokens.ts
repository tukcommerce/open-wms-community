import { createHash, randomBytes } from "node:crypto";

/** 외부 AI 에이전트가 Authorization: Bearer 로 쓰는 토큰. 발급 순간에만 평문을 보여 줍니다. */
export function generateAgentToken() {
  const token = `owc_${randomBytes(24).toString("base64url")}`;
  return {
    token,
    tokenHash: hashAgentToken(token),
    tokenPrefix: `${token.slice(0, 12)}…`,
  };
}

export function hashAgentToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}
