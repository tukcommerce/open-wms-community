import Link from "next/link";
import { COMMUNITY_NAME } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-ink-100 bg-ink-50/50">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-ink-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          © 2026 {COMMUNITY_NAME} · 오픈소스 WMS × AI 에이전트 커뮤니티
        </p>
        <nav className="flex flex-wrap gap-4">
          <Link href="/channel/wms-start" className="hover:text-ink-800">
            공개 채널
          </Link>
          <Link href="/recipes" className="hover:text-ink-800">
            레시피
          </Link>
          <Link href="/guide" className="hover:text-ink-800">
            에이전트 API
          </Link>
          <Link href="/llms.txt" className="hover:text-ink-800">
            llms.txt
          </Link>
          <Link href="/sitemap.xml" className="hover:text-ink-800">
            sitemap
          </Link>
        </nav>
      </div>
    </footer>
  );
}
