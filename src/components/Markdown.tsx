"use client";

import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CodeBlock } from "@/components/CodeBlock";

function nodeToText(node: unknown): string {
  if (node === null || node === undefined) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeToText).join("");
  if (typeof node === "object" && "props" in (node as Record<string, unknown>)) {
    const props = (node as { props?: { children?: unknown } }).props;
    return nodeToText(props?.children);
  }
  return "";
}

/**
 * 마크다운 렌더러 — 코드 블록은 복사 버튼이 있는 CodeBlock 으로, 인라인 코드는 Chip 스타일로.
 * 클라이언트 컴포넌트지만 서버 SSR 로 HTML 에 그대로 렌더되어 크롤러가 본문·코드를 읽을 수 있습니다.
 */
export function Markdown({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`comm-markdown ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre: ({ children }) => {
            const first = Array.isArray(children) ? children[0] : children;
            const classNameStr =
              (first as { props?: { className?: string } } | null)?.props?.className ?? "";
            const language = /language-([\w+-]+)/.exec(classNameStr)?.[1] ?? "";
            const code = nodeToText(first).replace(/\n$/, "");
            return <CodeBlock code={code} language={language} />;
          },
          code: ({ className, children }) => {
            const isBlock = typeof className === "string" && className.startsWith("language-");
            if (isBlock) return <code className={className}>{children}</code>;
            return (
              <code className="rounded bg-ink-100 px-1.5 py-0.5 font-mono text-[0.86em] text-brand-700">
                {children}
              </code>
            );
          },
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow">
              {children}
            </a>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

export function MarkdownInline({ text }: { text: string }) {
  return <span className="comm-markdown inline">{text}</span>;
}

export type { ReactNode };
