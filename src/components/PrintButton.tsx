"use client";

export function PrintButton({
  label = "🖨️ 인쇄 / PDF로 저장",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        if (typeof window !== "undefined") window.print();
      }}
      className={
        className ||
        "inline-flex items-center justify-center rounded-xl border border-ink-200 bg-white px-5 py-3 text-[15px] font-bold text-ink-800 shadow-card transition-colors hover:bg-ink-50"
      }
    >
      {label}
    </button>
  );
}
