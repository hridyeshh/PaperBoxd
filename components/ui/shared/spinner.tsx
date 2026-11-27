import { cn } from "@/lib/utils";

/**
 * Inline spinner for buttons and rows: a ring in currentColor with the icon
 * set's 1.75 stroke, so it sits on ink buttons, outline buttons and muted text
 * alike. 16px by default; size it with h-/w- classes like a lucide icon.
 */
export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={cn("cw-spin h-4 w-4 shrink-0", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.75" opacity="0.22" />
      <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" pathLength={100} strokeDasharray="28 100" />
    </svg>
  );
}
