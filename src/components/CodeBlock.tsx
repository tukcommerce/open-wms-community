"use client";

import { CopyButton } from "@/components/CopyButton";

export function CodeBlock({ code, language }: { code: string; language?: string }) {
  return (
    <div className="group my-2 overflow-hidden rounded-xl border border-ink-800 bg-ink-950 shadow-card">
      <div className="flex items-center justify-between border-b border-white/5 px-3 py-1.5">
        <span className="font-mono text-[11px] uppercase tracking-wide text-ink-400">{language || "code"}</span>
        <CopyButton text={code} label="코드 복사" copiedLabel="복사됨" />
      </div>
      <pre className="scrollbar-thin overflow-x-auto p-3.5 text-[13px] leading-relaxed text-ink-100">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}
