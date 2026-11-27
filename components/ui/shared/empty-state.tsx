"use client";

// One empty state, used everywhere. The rule it enforces: an empty surface on
// your own profile always offers the action that fills it, and an empty surface
// on someone else's profile never pretends you can do something about it.

import Link from "next/link";
import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  className,
}: {
  title: string;
  description?: string;
  /** Omit the action entirely when there is nothing useful for this viewer to do. */
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  className?: string;
}) {
  const action = actionLabel ? (
    actionHref ? (
      <Link href={actionHref} className="cw-btn cw-btn-ink mt-5">
        {actionLabel}
      </Link>
    ) : (
      <button type="button" onClick={onAction} className="cw-btn cw-btn-ink mt-5">
        {actionLabel}
      </button>
    )
  ) : null;

  return (
    <div className={cn("cw-panel flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      <p className="cw-h3">{title}</p>
      {description && <p className="mt-2 max-w-sm text-[14px] text-muted-foreground">{description}</p>}
      {action}
    </div>
  );
}
