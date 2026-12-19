import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { SiteHeader } from "@/components/SiteHeader";
import { getAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "회원가입",
  robots: { index: false, follow: false },
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const sp = await searchParams;
  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/chat";

  const ctx = await getAuthContext();
  if (ctx) redirect(next);

  return (
    <div className="flex min-h-screen flex-col bg-ink-50/40">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <AuthForm mode="signup" next={next} />
      </main>
    </div>
  );
}
