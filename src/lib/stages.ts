import type { Profile, StageAccess, StageRule } from "@/lib/types";

/**
 * 1~8단계 원트랙 성장 로드맵 — 별도의 Lv.1~5 등급을 두지 않고
 * 이 1~8단계 자체가 회원 배지이자 비법/기능 해금 단계입니다.
 *
 * ⚠️ 눈높이 규칙: 개발 용어 없이 초등학생도 읽는 쉬운 말로만 씁니다.
 */
export interface StageDef {
  stage: number;
  emoji: string;
  /** 단계 별명 (짧게) */
  name: string;
  /** 이 단계에서 새로 열리는 것 한 줄 */
  added: string;
  /** 이 단계까지 포함되는 기능 (누적) */
  featureLine: string;
  /** 기본 열림 방식 — 운영자가 /admin 에서 바꿀 수 있음 */
  access: StageAccess;
}

export const FIRST_STAGE = 1;
export const LAST_STAGE = 8;

export const STAGES: StageDef[] = [
  {
    stage: 1,
    emoji: "🚀",
    name: "첫걸음",
    added: "주문 수집 + 단순 CS 자동화(반자동)",
    featureLine: "주문 수집 + 단순 CS 자동화(반자동) + 무료 창고 프로그램",
    access: "free",
  },
  {
    stage: 2,
    emoji: "📊",
    name: "대시보드",
    added: "(자동/반자동) CS 자동화 + 대시보드",
    featureLine: "주문 수집 + (자동/반자동) CS 자동화 + 대시보드",
    access: "pass",
  },
  {
    stage: 3,
    emoji: "📦",
    name: "재고관리",
    added: "재고관리",
    featureLine: "+ 재고관리",
    access: "pass",
  },
  {
    stage: 4,
    emoji: "📋",
    name: "패킹 리스트",
    added: "패킹 리스트",
    featureLine: "+ 패킹 리스트",
    access: "pass",
  },
  {
    stage: 5,
    emoji: "🏷️",
    name: "송장 자동화·정산",
    added: "송장 출력 자동화(택배사 연동) + 대시보드 고도화(정산·안전재고 관리)",
    featureLine: "+ 송장 출력 자동화(택배사 연동) + 대시보드 고도화(정산·안전재고 관리)",
    access: "pass",
  },
  {
    stage: 6,
    emoji: "🖼️",
    name: "상세페이지",
    added: "상세페이지",
    featureLine: "+ 상세페이지",
    access: "consulting",
  },
  {
    stage: 7,
    emoji: "✍️",
    name: "컨텐츠 자동화",
    added: "컨텐츠 자동화",
    featureLine: "+ 컨텐츠 자동화",
    access: "consulting",
  },
  {
    stage: 8,
    emoji: "📣",
    name: "광고 자동화",
    added: "광고 자동화",
    featureLine: "+ 광고 자동화",
    access: "consulting",
  },
];

export function clampStage(value: unknown, fallback = FIRST_STAGE): number {
  const n = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(LAST_STAGE, Math.max(FIRST_STAGE, Math.trunc(n)));
}

export function stageDef(stage: number): StageDef {
  return STAGES.find((s) => s.stage === clampStage(stage)) ?? STAGES[0];
}

export function stageAccessLabel(access: StageAccess): string {
  switch (access) {
    case "free":
      return "🆓 무료";
    case "consulting":
      return "🧑‍🏫 유료·컨설팅";
    default:
      return "🎟️ 유료·패스";
  }
}

/** 2~8단계 잠긴 카드에 보여 주는 안내 — 그룹스터디/컨설팅 안내 */
export function lockNotice(stage: number, access: StageAccess): string {
  const s = clampStage(stage);
  if (access === "consulting") {
    return `🔒 ${s}단계 해금 시 열립니다 · 1:1 컨설팅/수강 안내`;
  }
  return `🔒 ${s}단계 해금 시 열립니다 · 그룹스터디/컨설팅 안내`;
}

/** 운영자·도우미는 모든 단계를 볼 수 있고, 회원은 unlocked_stage 까지 볼 수 있습니다. */
export function effectiveUnlockedStage(
  viewer?: Pick<Profile, "unlocked_stage" | "role"> | null,
): number {
  if (!viewer) return FIRST_STAGE;
  if (viewer.role === "admin" || viewer.role === "staff") return LAST_STAGE;
  return clampStage(viewer.unlocked_stage ?? FIRST_STAGE);
}

export function canAccessStage(
  viewer: Pick<Profile, "unlocked_stage" | "role"> | null | undefined,
  stage: number,
): boolean {
  return clampStage(stage) <= effectiveUnlockedStage(viewer);
}

/** DB(comm_stage_rules)의 운영자 설정을 기본 단계 정의에 덮어씌웁니다. */
export function mergeStageRules(rules: Partial<StageRule>[] | null | undefined): StageDef[] {
  if (!rules || rules.length === 0) return STAGES;
  const byStage = new Map<number, Partial<StageRule>>();
  for (const r of rules) {
    if (!r || typeof r.stage !== "number") continue;
    byStage.set(clampStage(r.stage), r);
  }
  return STAGES.map((base) => {
    const rule = byStage.get(base.stage);
    if (!rule) return base;
    const access: StageAccess =
      rule.access === "free" || rule.access === "pass" || rule.access === "consulting" ? rule.access : base.access;
    return {
      ...base,
      name: (rule.name && rule.name.trim()) || base.name,
      added: (rule.summary && rule.summary.trim()) || base.added,
      access,
    };
  });
}
