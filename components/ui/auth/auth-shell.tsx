"use client";

import type { ReactNode } from "react";
import { Playfair_Display } from "next/font/google";

import { cn } from "@/lib/utils";

const playfair = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "600", "700"],
});

interface AuthShellProps {
  /** Main title displayed above the form. */
  title: ReactNode;
  /** Optional supporting text shown under the title. */
  description?: ReactNode;
  /** Optional badge displayed above the title (e.g., "Welcome back"). */
  badge?: ReactNode;
  /** Optional content rendered in the left panel on desktop layouts. */
  sideContent?: ReactNode;
  /** Footer text or actions rendered below the form card. */
  footer?: ReactNode;
  /** The authentication form or children to render inside the card. */
  children: ReactNode;
  /** Additional classes for the form card. */
  className?: string;
}

/**
 * Responsive shell that composes the authentication page layout with an optional
 * marketing panel, contextual badge, and form card.
 */
export function AuthShell({
  title,
  description,
  badge = "Welcome back",
  sideContent,
  footer,
  children,
  className,
}: AuthShellProps) {
  return (
    <div className="relative flex min-h-screen w-full items-center justify-center" style={{ background: "#0a0a0a" }}>
      <div className={cn(
        "grid w-full max-w-6xl gap-10 px-6 py-12 md:px-12 lg:px-16 md:items-center",
        sideContent
          ? "grid-cols-1 md:grid-cols-[minmax(0,1.1fr)_minmax(0,420px)]"
          : "grid-cols-1"
      )}>
        {sideContent && (
          <div className="hidden flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] p-10 md:flex">
            {sideContent}
          </div>
        )}
        <div className={cn(
          "flex flex-col gap-8",
          !sideContent && "items-center"
        )}>
          <div className={cn(
            "flex flex-col gap-3",
            sideContent ? "text-center md:text-left" : "text-center"
          )}>
            {badge ? (
              <span className="inline-flex w-fit items-center gap-2 self-center rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium uppercase tracking-[0.25em] text-white/50 md:self-auto">
                {badge}
              </span>
            ) : null}
            <h1 className={cn("text-3xl font-bold text-white sm:text-4xl", playfair.className)}>
              {title}
            </h1>
            {description ? (
              <p className="text-sm text-white/50 sm:text-base">
                {description}
              </p>
            ) : null}
          </div>
          <div className={cn("w-full", "max-w-md sm:max-w-lg md:max-w-2xl lg:max-w-3xl", className)}>
            {children}
          </div>
          {footer ? (
            <div className={cn(
              "text-center text-sm text-white/40",
              sideContent && "md:text-left"
            )}>
              {footer}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

