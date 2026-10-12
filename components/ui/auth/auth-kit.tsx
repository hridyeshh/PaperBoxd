"use client";

import * as React from "react";
import { motion, AnimatePresence, useAnimationControls } from "framer-motion";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/primitives/input";
import { Label } from "@/components/ui/primitives/label";
import { Button } from "@/components/ui/primitives/button";

/**
 * Shared visual language for the web "front door" — auth and onboarding.
 * Deliberately not the app's regular `.dark` theme: a punchier, near-black
 * editorial canvas (matches OnboardingFlow's #0a0a0a) that reads as one
 * continuous corridor from sign-in through the aha moment, distinct from the
 * charcoal dark mode used elsewhere (home, profile, book pages).
 *
 * Headlines use a native Georgia/serif fallback via inline style rather than
 * next/font's Playfair_Display — that combination (this file's multi-weight
 * request under Turbopack) was rendering the h1 with no visible glyphs while
 * sibling text next to it rendered fine, so the dependency was dropped here
 * rather than chased further.
 */

export const authFieldStagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};

export const authFieldItem = {
  hidden: { opacity: 0, y: 14, filter: "blur(2px)" as const },
  show: { opacity: 1, y: 0, filter: "blur(0px)" as const },
};

export const authViewTransition = {
  initial: { opacity: 0, y: 20, filter: "blur(4px)" as const },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" as const },
  exit: { opacity: 0, y: -14, filter: "blur(4px)" as const },
  transition: { duration: 0.35, ease: [0.32, 0, 0.16, 1] as const },
};

export function AuthHeadline({
  title,
  subtitle,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
}) {
  return (
    <motion.div variants={authFieldItem} className="mb-8">
      <h1
        className="text-3xl font-bold text-white mb-2 leading-tight"
        style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
      >
        {title}
      </h1>
      {subtitle ? <p className="text-sm text-white/50">{subtitle}</p> : null}
    </motion.div>
  );
}

export function AuthFieldShell({
  label,
  htmlFor,
  error,
  action,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <motion.div variants={authFieldItem} className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={htmlFor} className="text-white/70 text-xs uppercase tracking-wider">
          {label}
        </Label>
        {action}
      </div>
      {children}
      <div className="text-xs min-h-[16px]">
        <AnimatePresence mode="wait">
          {error ? (
            <motion.p
              key={error}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.15 }}
              className="text-rose-400"
            >
              {error}
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

export const authInputClass = cn(
  "h-11 bg-white/5 border-white/10 text-white placeholder:text-white/20",
  "focus-visible:border-white/40 focus-visible:ring-0 focus-visible:ring-offset-0",
  "transition-colors duration-200",
);

export function AuthInput(props: React.ComponentProps<typeof Input> & { invalid?: boolean }) {
  const { className, invalid, ...rest } = props;
  return (
    <Input
      className={cn(authInputClass, invalid && "border-rose-500/50", className)}
      {...rest}
    />
  );
}

export function AuthPrimaryButton({
  children,
  className,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <motion.div
      variants={authFieldItem}
      whileHover={{ scale: props.disabled ? 1 : 1.01 }}
      whileTap={{ scale: props.disabled ? 1 : 0.98 }}
    >
      <Button
        className={cn(
          "w-full h-11 rounded-full font-medium text-sm transition-colors",
          "bg-white text-black hover:bg-white/90",
          "disabled:bg-white/10 disabled:text-white/30",
          className,
        )}
        {...props}
      >
        {children}
      </Button>
    </motion.div>
  );
}

export function AuthGhostButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <motion.div variants={authFieldItem} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}>
      <Button
        variant="ghost"
        className={cn("w-full h-11 rounded-full text-white/60 hover:text-white hover:bg-white/5 text-sm font-medium", className)}
        {...props}
      />
    </motion.div>
  );
}

export function AuthDivider({ text = "or" }: { text?: string }) {
  return (
    <motion.div variants={authFieldItem} className="flex items-center gap-3 py-1">
      <div className="h-px flex-1 bg-white/10" />
      <span className="text-[11px] uppercase tracking-widest text-white/30">{text}</span>
      <div className="h-px flex-1 bg-white/10" />
    </motion.div>
  );
}

export function AuthGoogleButton({
  onClick,
  disabled,
}: {
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <motion.div variants={authFieldItem} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={cn(
          "flex w-full items-center justify-center gap-2.5 rounded-full h-11 text-sm font-medium",
          "bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-colors",
          "disabled:opacity-40",
        )}
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
        </svg>
        Continue with Google
      </button>
    </motion.div>
  );
}

export function AuthFootnote({ children }: { children: React.ReactNode }) {
  return (
    <motion.p variants={authFieldItem} className="text-center text-sm text-white/40">
      {children}
    </motion.p>
  );
}

/**
 * Shake trigger for a whole card/form on a new error — same beat as the
 * iOS/Android auth shake. Bump the returned counter whenever an error
 * message changes to a non-null value; pass it to `ShakeOnError` as `trigger`.
 */
export function useShakeTrigger(errorKey: string | null | undefined) {
  const [trigger, setTrigger] = React.useState(0);
  React.useEffect(() => {
    if (errorKey) setTrigger((t) => t + 1);
  }, [errorKey]);
  return trigger;
}

export function ShakeOnError({
  trigger,
  children,
}: {
  trigger: number;
  children: React.ReactNode;
}) {
  const controls = useAnimationControls();
  const mounted = React.useRef(false);
  React.useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (trigger > 0) controls.start({ x: [0, -8, 8, -6, 6, -3, 0], transition: { duration: 0.4 } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);
  return <motion.div animate={controls}>{children}</motion.div>;
}

// ── OTP segmented input ──────────────────────────────────────────────────

export function OtpBoxInput({
  length = 6,
  value,
  onChange,
  disabled,
  autoFocus = true,
}: {
  length?: number;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [focused, setFocused] = React.useState(false);

  React.useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  const digits = Array.from({ length }, (_, i) => value[i] ?? "");
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <div
      className="relative flex justify-center gap-2"
      onClick={() => inputRef.current?.focus()}
    >
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        disabled={disabled}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={length}
        className="absolute inset-0 h-full w-full opacity-0"
        aria-label="Verification code"
      />
      {digits.map((digit, i) => {
        const isActive = focused && i === activeIndex;
        return (
          <div
            key={i}
            className={cn(
              "flex h-14 w-11 items-center justify-center rounded-lg text-xl font-semibold text-white",
              "bg-white/5 border transition-colors duration-150",
              isActive ? "border-white/70" : "border-white/10",
            )}
            style={isActive ? { boxShadow: "0 0 0 3px rgba(255,255,255,0.08)" } : undefined}
          >
            <AnimatePresence mode="wait" initial={false}>
              {digit ? (
                <motion.span
                  key={`${i}-${digit}`}
                  initial={{ scale: 1.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 420, damping: 22 }}
                >
                  {digit}
                </motion.span>
              ) : null}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
