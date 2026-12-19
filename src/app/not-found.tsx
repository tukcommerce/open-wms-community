import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <p className="text-5xl">🧭</p>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-ink-950">페이지를 찾을 수 없습니다</h1>
        <p className="mt-2 max-w-md text-sm leading-6 text-ink-500">
          주소가 바뀌었거나 삭제된 글일 수 있습니다. 커뮤니티 홈에서 공개 채널과 레시피를 다시 둘러보세요.
        </p>
        <div className="mt-6 flex gap-2">
          <Link href="/" className="btn-primary">
            커뮤니티 홈으로
          </Link>
          <Link href="/recipes" className="btn-secondary">
            레시피 보기
          </Link>
        </div>
      </main>
    </div>
  );
}
