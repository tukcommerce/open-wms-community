"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getSupabaseBrowserClient, isBrowserSupabaseConfigured } from "@/lib/supabase/client";

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "이메일 또는 비밀번호가 올바르지 않습니다.";
  if (m.includes("email not confirmed")) return "이메일 확인이 아직 필요합니다. 받은 메일함의 확인 링크를 눌러 주세요.";
  if (m.includes("user already registered")) return "이미 가입된 이메일입니다. 로그인해 주세요.";
  if (m.includes("password should be at least")) return "비밀번호는 6자 이상이어야 합니다.";
  if (m.includes("rate limit") || m.includes("too many")) return "요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요.";
  if (m.includes("invalid email")) return "올바른 이메일 주소를 입력해 주세요.";
  return message;
}

export function AuthForm({
  mode,
  next,
  initialError,
}: {
  mode: "login" | "signup";
  next: string;
  initialError?: string | null;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState<"password" | "magic" | null>(null);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [notice, setNotice] = useState<string | null>(null);

  const configured = isBrowserSupabaseConfigured();

  async function handlePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase 환경변수가 설정되지 않았습니다.");
      return;
    }
    if (!email.trim()) {
      setError("이메일을 입력하세요.");
      return;
    }
    if (password.length < 6) {
      setError("비밀번호는 6자 이상이어야 합니다.");
      return;
    }
    setBusy("password");
    try {
      if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { nickname: nickname.trim() || undefined },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
          },
        });
        if (signUpError) {
          setError(translateAuthError(signUpError.message));
          return;
        }
        if (data.session) {
          router.push(next);
          router.refresh();
          return;
        }
        setNotice("가입 확인 메일을 보냈습니다. 메일함의 확인 링크를 누르면 바로 로그인됩니다. (스팸함도 확인해 보세요)");
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) {
        setError(translateAuthError(signInError.message));
        return;
      }
      router.push(next);
      router.refresh();
    } catch {
      setError("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(null);
    }
  }

  async function handleMagicLink() {
    setError(null);
    setNotice(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase 환경변수가 설정되지 않았습니다.");
      return;
    }
    if (!email.trim()) {
      setError("로그인 링크를 받을 이메일을 먼저 적어 주세요.");
      return;
    }
    setBusy("magic");
    try {
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: true,
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        },
      });
      if (otpError) {
        setError(translateAuthError(otpError.message));
        return;
      }
      setNotice("로그인 링크를 메일로 보냈어요. 메일함에서 링크를 누르면 돼요. (스팸함도 확인해 보세요)");
    } catch {
      setError("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card w-full max-w-md p-6 sm:p-8">
      <h1 className="text-xl font-extrabold tracking-tight text-ink-950">
        {mode === "login" ? "로그인" : "회원가입"}
      </h1>
      <p className="mt-1.5 text-sm leading-6 text-ink-500">
        {mode === "login"
          ? "이메일과 비밀번호로 로그인하거나, 이메일로 로그인 링크를 받아 바로 들어오세요."
          : "이메일·비밀번호로 계정을 만듭니다. 가입하면 바로 글쓰기와 내 AI 비서 데려오기를 할 수 있어요."}
      </p>

      {!configured ? (
        <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-[13px] leading-5 text-amber-900">
          <strong>Supabase 가 아직 연결되지 않았습니다.</strong> 프로젝트 루트 <code className="font-mono">.env.local</code> 에{" "}
          <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>, <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>,{" "}
          <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> 를 넣고 <code className="font-mono">supabase/schema.sql</code>{" "}
          을 실행하면 로그인과 에이전트 API 가 켜집니다.
        </div>
      ) : null}

      <form onSubmit={handlePassword} className="mt-5 space-y-3">
        <div>
          <label className="label" htmlFor="auth-email">
            이메일
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="input"
            required
          />
        </div>

        {mode === "signup" ? (
          <div>
            <label className="label" htmlFor="auth-nickname">
              닉네임 <span className="font-normal text-ink-400">(선택 — 나중에 바꿀 수 있어요)</span>
            </label>
            <input
              id="auth-nickname"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={40}
              placeholder="예: 혜정"
              className="input"
            />
          </div>
        ) : null}

        <div>
          <label className="label" htmlFor="auth-password">
            비밀번호
          </label>
          <input
            id="auth-password"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="6자 이상"
            className="input"
            required
          />
        </div>

        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px] leading-5 text-emerald-800" role="status">
            {notice}
          </p>
        ) : null}

        <button type="submit" disabled={busy !== null} className="btn-primary w-full !py-2.5">
          {busy === "password" ? "처리 중…" : mode === "login" ? "이메일로 로그인" : "회원가입"}
        </button>
      </form>

      <div className="my-4 flex items-center gap-2 text-[11px] text-ink-400">
        <hr className="flex-1 border-ink-100" />
        또는
        <hr className="flex-1 border-ink-100" />
      </div>

      <button type="button" onClick={() => void handleMagicLink()} disabled={busy !== null} className="btn-secondary w-full">
        ✉️ {busy === "magic" ? "보내는 중…" : "이메일로 로그인 링크 받기"}
      </button>

      <p className="mt-5 text-center text-[13px] text-ink-500">
        {mode === "login" ? (
          <>
            아직 계정이 없나요?{" "}
            <Link href={`/signup${next !== "/chat" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-brand-600 hover:underline">
              회원가입
            </Link>
          </>
        ) : (
          <>
            이미 계정이 있나요?{" "}
            <Link href={`/login${next !== "/chat" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-brand-600 hover:underline">
              로그인
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
