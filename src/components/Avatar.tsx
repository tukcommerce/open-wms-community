export function Avatar({
  emoji,
  label,
  color,
  size = "md",
}: {
  emoji?: string | null;
  label?: string | null;
  color?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const sizeClass =
    size === "sm" ? "h-7 w-7 text-[13px]" : size === "lg" ? "h-11 w-11 text-xl" : "h-9 w-9 text-base";
  const hasEmoji = Boolean(emoji && emoji.trim());
  const initial = (label || "?").trim().slice(0, 1).toUpperCase();

  return (
    <span
      aria-hidden="true"
      className={`inline-flex ${sizeClass} shrink-0 items-center justify-center rounded-xl border font-semibold leading-none`}
      style={
        color
          ? { backgroundColor: `${color}1f`, borderColor: `${color}66`, color }
          : { backgroundColor: "#eceef2", borderColor: "#d5dae3", color: "#414c5e" }
      }
    >
      {hasEmoji ? emoji : initial}
    </span>
  );
}
