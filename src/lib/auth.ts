import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export interface AuthContext {
  supabase: SupabaseClient;
  user: User;
  profile: Profile;
}

export function defaultNickname(user: Pick<User, "email" | "user_metadata">) {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const nick = typeof meta.nickname === "string" ? meta.nickname.trim() : "";
  if (nick) return nick.slice(0, 40);
  const email = user.email ?? "";
  return (email.split("@")[0] || "member").slice(0, 40);
}

export async function fetchProfile(supabase: SupabaseClient, userId: string): Promise<Profile | null> {
  const { data } = await supabase
    .from("comm_profiles")
    .select("id, nickname, avatar_emoji, bio")
    .eq("id", userId)
    .maybeSingle();
  return (data as Profile | null) ?? null;
}

/** 로그인 세션 + 프로필(없으면 자동 생성). 로그인 전이면 null. */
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
    const { data } = await supabase
      .from("comm_profiles")
      .upsert({ id: user.id, nickname, avatar_emoji: "🙂" }, { onConflict: "id" })
      .select("id, nickname, avatar_emoji, bio")
      .single();
    profile = (data as Profile | null) ?? { id: user.id, nickname, avatar_emoji: "🙂", bio: null };
  }

  return { supabase, user, profile };
}
