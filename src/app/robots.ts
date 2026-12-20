import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** AI 검색·답변 엔진 크롤러 — 공개 SSR 페이지 접근을 명시적으로 허용 */
const AI_BOTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "Amazonbot",
  "cohere-ai",
  "meta-externalagent",
  "Bytespider",
];

const PUBLIC_ALLOW = ["/", "/channel/", "/post/", "/recipes", "/manual", "/guide", "/hall", "/llms.txt"];
const PRIVATE_DISALLOW = ["/api/", "/admin", "/chat", "/onboarding", "/login", "/signup", "/auth/"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: PUBLIC_ALLOW, disallow: PRIVATE_DISALLOW },
      { userAgent: AI_BOTS, allow: PUBLIC_ALLOW, disallow: PRIVATE_DISALLOW },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
