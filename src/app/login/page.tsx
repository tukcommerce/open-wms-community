import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { SiteHeader } from "@/components/SiteHeader";
import { getAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "로그인",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/chat";

  const ctx = await getAuthContext();
  if (ctx) redirect(next);

  let initialError: string | null = null;
  if (sp.error === "auth_callback") {
    initialError = "로그인 링크가 만료되었거나 올바르지 않습니다. 다시 시도해 주세요.";
  } else if (sp.error === "unconfigured") {
    initialError = "Supabase 연결이 아직 설정되지 않았습니다.";
  }

  return (
    <div className="flex min-h-screen flex-col bg-ink-50/40">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <AuthForm mode="login" next={next} initialError={initialError} />
      </main>
    </div>
  );
}
