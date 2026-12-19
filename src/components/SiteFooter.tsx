import Link from "next/link";
import { BRAND_SUB, COMMUNITY_NAME } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-ink-100 bg-ink-50/50 print:hidden">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-ink-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          © 2026 {COMMUNITY_NAME} <span className="text-xs text-ink-400">({BRAND_SUB})</span>
        </p>
        <nav className="flex flex-wrap gap-4">
          <Link href="/channel/wms-start" className="hover:text-ink-800">
            대화방
          </Link>
          <Link href="/manual" className="font-semibold text-brand-700 hover:text-brand-800">
            📖 매뉴얼 북
          </Link>
          <Link href="/recipes" className="hover:text-ink-800">
            따라하기
          </Link>
          <Link href="/guide" className="hover:text-ink-800">
            사용법
          </Link>
        </nav>
      </div>
    </footer>
  );
}
