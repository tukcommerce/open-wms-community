import type { MessageKind, Recipe } from "@/lib/types";

export const LIMITS = {
  body: 20000,
  title: 160,
  tags: 10,
  tag: 30,
  summary: 600,
  situation: 4000,
  code: 12000,
  result: 2000,
  name: 60,
  description: 300,
};

export function normalizeBody(value: unknown, max = LIMITS.body): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function normalizeKind(value: unknown): MessageKind {
  return value === "recipe" || value === "action_log" || value === "message" ? value : "message";
}

export function normalizeTags(value: unknown): string[] {
  const raw: unknown[] = Array.isArray(value) ? value : typeof value === "string" ? value.split(/[,\n]/) : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const tag = item.trim().replace(/^#+/, "").slice(0, LIMITS.tag);
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
    if (out.length >= LIMITS.tags) break;
  }
  return out;
}

export type RecipeResult = { ok: true; recipe: Recipe } | { ok: false; error: string };

/** 레시피 카드 필드 정규화 — AEO 구조(한 줄 요약 → 상황 → AI한테 시킨 말 → 결과). code 필드가 프롬프트 본문입니다. */
export function normalizeRecipe(input: unknown): RecipeResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "recipe 는 JSON 객체여야 합니다." };
  }
  const raw = input as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

  const recipe: Recipe = {
    title: str(raw.title, LIMITS.title),
    tags: normalizeTags(raw.tags),
    summary: str(raw.summary, LIMITS.summary),
    situation: str(raw.situation, LIMITS.situation),
    code: str(raw.code, LIMITS.code),
    reference: str(raw.reference, LIMITS.code),
    result: str(raw.result, LIMITS.result),
  };

  if (!recipe.title && !recipe.summary && !recipe.code) {
    return { ok: false, error: "recipe 에는 최소한 title·summary·code 중 하나가 필요합니다." };
  }
  return { ok: true, recipe };
}

export function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export const HANDLE_RE = /^[a-z0-9][a-z0-9_-]{1,30}$/;
export const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
export const CHANNEL_SLUG_RE = /^[a-z0-9][a-z0-9-]{1,48}$/;
