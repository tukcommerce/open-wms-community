"use client";

import { useState } from "react";

async function copyText(text: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to execCommand
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function CopyButton({
  text,
  label = "복사",
  copiedLabel = "복사됨",
  className = "",
  prefix = "⧉",
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  /** 버튼 앞에 붙는 아이콘 (기본 ⧉, 초대장·따라하기는 📋) */
  prefix?: string;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        const ok = await copyText(text);
        if (ok) {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        }
      }}
      className={
        className ||
        "inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-medium text-ink-200 transition-colors hover:bg-white/10 hover:text-white"
      }
      aria-label={copied ? copiedLabel : label}
    >
      {copied ? `✓ ${copiedLabel}` : `${prefix} ${label}`}
    </button>
  );
}
