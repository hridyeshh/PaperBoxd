"use client";

import type { ReactNode } from "react";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { PaperboxdLogo } from "@/components/ui/brand/paperboxd-logo";

interface AuthShellProps {
  /** Main title displayed above the form. */
  title: ReactNode;
  /** Optional supporting text shown under the title. */
  description?: ReactNode;
  /** Optional small label above the title (e.g., "Welcome back"). */
  badge?: ReactNode;
  /** Footer text or actions rendered below the form. */
  footer?: ReactNode;
  /** The authentication form or children to render. */
  children: ReactNode;
  /** Additional classes for the form wrapper. */
  className?: string;
}

/**
 * Single-column page for the auth side flows (forgot password, code login,
 * reset): logo on top, one 400px column on paper, Cover Wall type.
 */
export function AuthShell({
  title,
  description,
  badge = "Welcome back",
  footer,
  children,
  className,
}: AuthShellProps) {
  return (
    <div className="flex min-h-screen w-full flex-col bg-background text-foreground">
      <div className="cw-wrap flex h-16 items-center">
        <Link href="/"><PaperboxdLogo /></Link>
      </div>
      <div className="flex flex-1 items-center justify-center px-5 pt-6 pb-16">
        <div className="flex w-full max-w-[400px] flex-col gap-7">
          <div className="flex flex-col gap-2">
            {badge ? <span className="cw-label">{badge}</span> : null}
            <h1 className="cw-h2">{title}</h1>
            {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
          </div>
          <div className={cn("w-full", className)}>{children}</div>
          {footer ? <div className="text-center text-sm text-muted-foreground">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}
