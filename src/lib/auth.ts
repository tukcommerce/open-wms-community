import type { SupabaseClient, User } from "@supabase/supabase-js";
import { normalizeProfile, selectProfiles } from "@/lib/hydrate";
import { isAdminEmail, normalizeRole } from "@/lib/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/public";
import type { Profile } from "@/lib/types";

export interface AuthContext {
  supabase: SupabaseClient;
  user: User;
  profile: Profile;
  /** 로그인 이메일 (화면 표시·운영자 판별용) */
  email: string | null;
}

export function defaultNickname(user: Pick<User, "email" | "user_metadata">) {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const nick = typeof meta.nickname === "string" ? meta.nickname.trim() : "";
  if (nick) return nick.slice(0, 40);
  const email = user.email ?? "";
  return (email.split("@")[0] || "member").slice(0, 40);
}

export async function fetchProfile(supabase: SupabaseClient, userId: string): Promise<Profile | null> {
  const { data, error } = await selectProfiles<Partial<Profile>>((cols) =>
    supabase.from("comm_profiles").select(cols).eq("id", userId).maybeSingle(),
  );
  if (error || !data) return null;
  return normalizeProfile(data);
}

/* 첫 가입자 부트스트랩 — 운영자가 아직 한 명도 없을 때만 맨 먼저 가입한 회원을 운영자로 */
let adminKnownUntil = 0;
async function promoteFirstOperatorIfNeeded(profile: Profile, userId: string): Promise<Profile> {
  if (profile.role === "admin" || profile.role === "staff") return profile;
  if (Date.now() < adminKnownUntil) return profile;

  const admin = getAdminClient();
  if (!admin) return profile;
  try {
    const { data: admins, error } = await admin.from("comm_profiles").select("id").eq("role", "admin").limit(1);
    if (error) return profile; // 업그레이드 SQL 전(role 컬럼 없음)에는 건너뜁니다.
    if ((admins ?? []).length > 0) {
      adminKnownUntil = Date.now() + 60_000;
      return profile;
    }
    const { data: earliest } = await admin
      .from("comm_profiles")
      .select("id")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (earliest && (earliest as { id: string }).id === userId) {
      const { error: upErr } = await admin.from("comm_profiles").update({ role: "admin" }).eq("id", userId);
      if (!upErr) {
        adminKnownUntil = 0;
        return { ...profile, role: "admin" };
      }
    }
  } catch {
    // 무시 — 일반 회원으로 계속 이용
  }
  return profile;
}

/** 로그인 세션 + 프로필(없으면 자동 생성) + 역할 보정. 로그인 전이면 null. */
export async function getAuthContext(): Promise<AuthContext | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  let profile = await fetchProfile(supabase, user.id);
  if (!profile) {
    const nickname = defaultNickname(user);
    // 업그레이드 전에도 안전하도록 기본 컬럼만으로 생성합니다.
    const { data } = await supabase
      .from("comm_profiles")
      .upsert({ id: user.id, nickname, avatar_emoji: "🙂" }, { onConflict: "id" })
      .select("id, nickname, avatar_emoji, bio")
      .single();
    profile = normalizeProfile((data as Partial<Profile> | null) ?? { id: user.id, nickname, avatar_emoji: "🙂", bio: null });
  }

  const email = user.email ?? null;

  // ADMIN_EMAILS 환경변수(기본 ceo@visionventory.ai 포함) → 자동으로 운영자
  if (isAdminEmail(email) && profile.role !== "admin") {
    const admin = getAdminClient();
    if (admin) {
      try {
        await admin.from("comm_profiles").update({ role: "admin" }).eq("id", user.id);
      } catch {
        // 업그레이드 전이면 메모리상으로만 운영자로 동작합니다.
      }
    }
    profile = { ...profile, role: "admin" };
  } else if (!profile.role) {
    profile = { ...profile, role: normalizeRole("member") };
  }

  // 첫 가입자 부트스트랩 (운영자 계정이 아직 없을 때)
  profile = await promoteFirstOperatorIfNeeded(profile, user.id);

  return { supabase, user, profile, email };
}
