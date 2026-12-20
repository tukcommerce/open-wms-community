import type { Profile, UserRole } from "@/lib/types";

/**
 * 역할 3단계: member(일반 회원) · staff(🛡️ 도우미/스텝) · admin(👑 총괄 운영자)
 * 운영자 지정은 ADMIN_EMAILS 환경변수(기본 ceo@visionventory.ai 포함) 또는
 * 첫 가입자 부트스트랩으로 이뤄집니다.
 */
export const DEFAULT_ADMIN_EMAILS = ["ceo@visionventory.ai"];

export function adminEmails(): string[] {
  const fromEnv = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ADMIN_EMAILS.map((e) => e.toLowerCase()), ...fromEnv]));
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return adminEmails().includes(email.trim().toLowerCase());
}

export function isAdminRole(role?: string | null): boolean {
  return role === "admin";
}

export function isStaffRole(role?: string | null): boolean {
  return role === "staff" || role === "admin";
}

export function isAdmin(profile?: Pick<Profile, "role"> | null): boolean {
  return profile?.role === "admin";
}

export function isStaffOrAdmin(profile?: Pick<Profile, "role"> | null): boolean {
  return profile?.role === "staff" || profile?.role === "admin";
}

export function normalizeRole(value: unknown, fallback: UserRole = "member"): UserRole {
  return value === "admin" || value === "staff" || value === "member" ? value : fallback;
}

/** 화면에 붙는 역할 배지 (일반 회원은 배지 없음) */
export function roleBadge(role?: string | null): string | null {
  if (role === "admin") return "👑 운영자";
  if (role === "staff") return "🛡️ 도우미";
  return null;
}

export function roleLabel(role?: string | null): string {
  if (role === "admin") return "👑 총괄 운영자";
  if (role === "staff") return "🛡️ 도우미(스텝)";
  return "일반 회원";
}
