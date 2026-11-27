"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Mail, X } from "lucide-react";
import { toast } from "sonner";
import { Cover } from "@/components/ui/shared/cover";
import { AUTH_BOOK_COVERS } from "@/components/ui/auth/auth-book-columns";
import { signInWithGoogle } from "@/lib/auth-client";
import { rememberNext } from "@/lib/auth/next-path";

export type GateAction = "to-read" | "reading" | "read" | "like" | "list" | "share" | "write" | "rate";

const COPY: Record<GateAction, [kicker: string, title: (t: string) => string]> = {
  "to-read": ["Want to read", (t) => `Save ${t} to your wall.`],
  reading: ["Reading", (t) => `Track ${t} page by page.`],
  read: ["Finished", (t) => `Log ${t} as finished.`],
  like: ["Like", (t) => `Keep ${t} with the ones you love.`],
  list: ["Lists", (t) => `Put ${t} on a list.`],
  share: ["Share", (t) => `Send ${t} to a friend.`],
  write: ["Write", (t) => `Write about ${t}.`],
  rate: ["Rate", (t) => `Give ${t} your stars.`],
};

const COVER_SHADOW = "0 22px 40px -16px rgba(0,0,0,.55), 0 2px 4px rgba(0,0,0,.2)";
const WALL_TILT = ["-rotate-6 translate-y-2", "z-10 -translate-y-1", "rotate-6 translate-y-2"];

/**
 * The sign-up gate (canvas SignupGate.dc.html): what a signed-out visitor sees
 * when they tap something that needs an account. Keeps the book on screen and
 * says what signing up gets them. Centred card from 640px, bottom sheet below.
 * Every way in brings the reader back to this page (lib/auth/next-path).
 */
export function SignupGate({
  open,
  onOpenChange,
  action,
  book,
  tint,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  action?: GateAction;
  /** The book the gate opened on; without one it speaks for Paperboxd. */
  book?: { title: string; cover: string };
  /** The cover's tint (useCoverTint) for the art panel. */
  tint?: string;
}) {
  const here = usePathname();
  const next = encodeURIComponent(here);
  const [kicker, title] = book && action
    ? [COPY[action][0], COPY[action][1](book.title)]
    : ["Paperboxd", "Your reading, on one wall."];

  const google = () => {
    rememberNext(here);
    signInWithGoogle().catch(() => toast.error("Couldn't reach Google. Try again, or continue with email."));
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="cw-gate-scrim fixed inset-0 z-[150] bg-[rgb(10_10_9/.42)]" />
        <DialogPrimitive.Content className="cw-gate fixed inset-x-0 bottom-0 z-[150] flex flex-col overflow-hidden rounded-t-[28px] bg-card text-foreground shadow-[var(--shadow-pop)] outline-none sm:inset-0 sm:m-auto sm:grid sm:h-fit sm:w-[720px] sm:max-w-[calc(100vw-32px)] sm:grid-cols-[250px_1fr] sm:rounded-[28px]">
          <div className="hidden place-items-center px-[30px] py-10 sm:grid" style={{ background: tint ?? "#C9D3DB" }}>
            {book ? (
              <span className="cw-gate-cv block w-[150px] -rotate-3 rounded-[3px]" style={{ boxShadow: COVER_SHADOW }}>
                <Cover src={book.cover} title={book.title} alt="" />
              </span>
            ) : (
              <div className="cw-gate-cv flex -space-x-7">
                {AUTH_BOOK_COVERS.slice(0, 3).map((src, i) => (
                  <span key={src} className={`block w-[84px] rounded-[3px] ${WALL_TILT[i]}`} style={{ boxShadow: COVER_SHADOW }}>
                    <Cover src={src} title="" alt="" sizes="84px" />
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="relative flex flex-col gap-3 px-[22px] pt-2.5 pb-[max(30px,env(safe-area-inset-bottom))] sm:px-8 sm:pt-[34px] sm:pb-7">
            <div className="mx-auto mb-2 h-[5px] w-10 rounded-full bg-surface-3 sm:hidden" aria-hidden />
            <div className="flex items-start gap-3.5">
              {book && (
                <span className="block w-[58px] flex-none sm:hidden">
                  <Cover src={book.cover} title={book.title} alt="" sizes="58px" />
                </span>
              )}
              <div className="flex flex-col gap-1.5 sm:gap-3.5">
                <span className="cw-label">{kicker}</span>
                <DialogPrimitive.Title className="text-[20px] font-semibold leading-[1.12] tracking-[-0.02em] sm:text-[28px] sm:leading-[1.08] sm:tracking-[-0.03em]">
                  {title}
                </DialogPrimitive.Title>
              </div>
            </div>
            <DialogPrimitive.Description className="mb-1 text-sm text-muted-foreground sm:mb-1.5">
              Free. Your shelves, diary, streak and friends come with you<span className="hidden sm:inline"> to the app</span>.
            </DialogPrimitive.Description>

            <button type="button" onClick={google} className="cw-btn cw-btn-ink cw-btn-lg w-full">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="currentColor">
                <path d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.7 4.7 0 0 1-2 3v2.5h3.3c1.9-1.8 2.9-4.4 2.9-7.4z" />
                <path d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3v2.6A10 10 0 0 0 12 22z" opacity=".85" />
                <path d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3A10 10 0 0 0 2 12c0 1.6.4 3.1 1 4.6L6.4 14z" opacity=".7" />
                <path d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3 7.4L6.4 10C7.2 7.8 9.4 6 12 6z" opacity=".55" />
              </svg>
              Continue with Google
            </button>
            <Link href={`/auth?view=sign-up&next=${next}`} className="cw-btn cw-btn-line cw-btn-lg w-full">
              <Mail className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
              Continue with email
            </Link>

            <div className="flex items-center justify-between sm:mt-1.5">
              <span className="text-sm">
                Already reading? <Link href={`/auth?next=${next}`} className="cw-link">Sign in</Link>
              </span>
              <DialogPrimitive.Close className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                Not now
              </DialogPrimitive.Close>
            </div>
            <p className="mt-1.5 hidden text-[12.5px] text-muted-foreground sm:block">
              By continuing you agree to the <Link href="/terms" className="underline underline-offset-2">Terms</Link> and{" "}
              <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>.
            </p>

            {/* Last in the DOM so focus opens on Continue with Google. */}
            <DialogPrimitive.Close
              aria-label="Close"
              className="absolute top-3.5 right-3.5 hidden h-9 w-9 place-items-center rounded-full bg-surface-2 transition-colors hover:bg-surface-3 sm:grid"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
