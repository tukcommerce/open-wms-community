import Link from "next/link";
import { getAuthContext } from "@/lib/auth";
import { BRAND_SUB, COMMUNITY_NAME } from "@/lib/site";

export async function SiteHeader() {
  let loggedIn = false;
  let nickname: string | null = null;
  try {
    const ctx = await getAuthContext();
    loggedIn = Boolean(ctx);
    nickname = ctx?.profile.nickname ?? null;
  } catch {
    loggedIn = false;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/90 backdrop-blur print:hidden">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link href="/" className="flex min-w-0 shrink items-center gap-2 font-extrabold text-ink-900">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={28} height={28} className="shrink-0 rounded-lg" />
          <span className="truncate text-[15px] tracking-tight">{COMMUNITY_NAME}</span>
          <span className="hidden shrink-0 text-[10px] font-semibold tracking-wide text-ink-400 sm:inline">
            {BRAND_SUB}
          </span>
        </Link>
        <nav className="flex shrink-0 items-center gap-0.5 text-sm">
          <Link
            href="/channel/wms-start"
            className="hidden rounded-md px-2.5 py-1.5 text-ink-600 hover:bg-ink-100 hover:text-ink-900 sm:inline-flex"
          >
            대화방
          </Link>
          <Link href="/recipes" className="hidden rounded-md px-2.5 py-1.5 text-ink-600 hover:bg-ink-100 hover:text-ink-900 sm:inline-flex">
            따라하기
          </Link>
          <Link
            href="/manual"
            className="rounded-md px-2.5 py-1.5 font-bold text-brand-700 hover:bg-brand-50 hover:text-brand-800"
          >
            📖 매뉴얼 북
          </Link>
          <Link href="/guide" className="hidden rounded-md px-2.5 py-1.5 text-ink-600 hover:bg-ink-100 hover:text-ink-900 lg:inline-flex">
            사용법
          </Link>
          {loggedIn ? (
            <Link href="/chat" className="btn-primary ml-1 !py-1.5">
              {nickname ? `${nickname} · 내 대화방` : "내 대화방 열기"}
            </Link>
          ) : (
            <>
              <Link href="/login" className="ml-1 rounded-md px-2.5 py-1.5 text-ink-600 hover:bg-ink-100 hover:text-ink-900">
                로그인
              </Link>
              <Link href="/signup" className="btn-primary ml-1 !py-1.5">
                시작하기
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
