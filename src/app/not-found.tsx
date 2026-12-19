import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <p className="text-5xl">🧭</p>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-ink-950">페이지를 찾을 수 없어요</h1>
        <p className="mt-2 max-w-md text-sm leading-6 text-ink-500">
          주소가 바뀌었거나 지워진 글이에요. 첫 화면에서 다시 둘러보세요.
        </p>
        <div className="mt-6 flex gap-2">
          <Link href="/" className="btn-primary">
            첫 화면으로
          </Link>
          <Link href="/recipes" className="btn-secondary">
            따라하기 보기
          </Link>
        </div>
      </main>
    </div>
  );
}
