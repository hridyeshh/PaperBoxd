"use client";

// Shared marketing-site chrome: the fixed nav and the footer, used by the
// landing page, /case-studies, /faq and the 404. Cover Wall: same look as the
// signed-in top bar (home-layout-header.tsx). Styles: .cw-nav* in globals.css.

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AboutUsDialog } from "@/components/ui/dialogs/about-us-dialog";
import { PaperboxdLogo } from "@/components/ui/brand/paperboxd-logo";
import { cn } from "@/lib/utils";

export type NavLink = { label: string; href: string };

// Landing uses in-page anchors; standalone pages route back to the landing hash.
export const LANDING_NAV_LINKS: NavLink[] = [
  { label: "How it works", href: "#how" },
  { label: "Research", href: "/case-studies" },
  { label: "FAQ", href: "#faq" },
];

export const WEB_NAV_LINKS: NavLink[] = [
  { label: "How it works", href: "/#how" },
  { label: "Research", href: "/case-studies" },
  { label: "FAQ", href: "/faq" },
];

interface LandingNavProps {
  dialogOpen?: boolean;
  links?: NavLink[];
  /** Active link label — rendered at full contrast. */
  active?: string;
  /** Force the dark treatment (used by the always-dark 404). */
  forceDark?: boolean;
}

export function LandingNav({ dialogOpen = false, links = LANDING_NAV_LINKS, active, forceDark = false }: LandingNavProps) {
  // Over a [data-nav-dark] band the nav switches to the dark tokens.
  const [overDark, setOverDark] = useState(forceDark);
  const [atTop, setAtTop] = useState(true);
  useEffect(() => {
    if (forceDark) { setOverDark(true); return; }
    const on = () => {
      setAtTop(window.scrollY < 8);
      let isDark = false;
      document.querySelectorAll("[data-nav-dark]").forEach((s) => {
        const r = s.getBoundingClientRect();
        if (r.top < 64 && r.bottom > 64) isDark = true;
      });
      setOverDark(isDark);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [forceDark]);

  return (
    <header
      className={cn("cw-nav", atTop && !forceDark && "is-top", overDark && "dark", dialogOpen && "pointer-events-none opacity-0")}
    >
      <div className="cw-wrap flex h-full items-center gap-[18px]">
        <Link href="/" aria-label="Paperboxd home"><PaperboxdLogo /></Link>
        <div className="ml-auto flex items-center gap-1">
          <nav className="cw-nav-links" aria-label="Sections">
            {links.map((l) =>
              l.href.startsWith("#") ? (
                <a key={l.label} href={l.href}>{l.label}</a>
              ) : (
                <Link key={l.label} href={l.href} aria-current={l.label === active ? "page" : undefined}>{l.label}</Link>
              ),
            )}
          </nav>
          <Link href="/auth" className="inline-flex h-10 items-center rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">Sign in</Link>
          <Link href="/auth" className="cw-btn cw-btn-ink cw-btn-sm-mobile ml-1">Join free</Link>
        </div>
      </div>
    </header>
  );
}

// ── Footer ────────────────────────────────────────────────────────────────────

interface LandingFooterProps {
  aboutOpen: boolean; setAboutOpen: (v: boolean) => void;
}

const SOCIALS = [
  { label: "X", href: "https://x.com/hridyeshhh", path: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.738l7.73-8.835L1.254 2.25H8.08l4.261 5.635 5.903-5.635Zm-1.161 17.52h1.833L7.084 4.126H5.117z" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/hridyeshh/", path: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" },
  { label: "GitHub", href: "https://github.com/hridyeshh/PaperBoxd", path: "M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0 1 12 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" },
];

export function LandingFooter({ aboutOpen, setAboutOpen }: LandingFooterProps) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleNewsletter = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email || submitting) return;
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source: "landing-footer" }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMsg({ type: "success", text: data.message || "You're in. Welcome." });
        setEmail("");
        setTimeout(() => setMsg(null), 5000);
      } else {
        setMsg({ type: "error", text: data.error || "Something went wrong." });
      }
    } catch {
      setMsg({ type: "error", text: "Failed to subscribe. Try again later." });
    } finally {
      setSubmitting(false);
    }
  };

  const link = "block text-sm text-muted-foreground transition-colors hover:text-foreground";

  return (
    <>
      <footer className="border-t border-border bg-background pb-12 pt-14 text-foreground">
        <div className="cw-wrap">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
            <div className="flex max-w-[320px] flex-col gap-4">
              <Link href="/" aria-label="Paperboxd home"><PaperboxdLogo /></Link>
              <p className="text-sm text-muted-foreground">New features and updates, first. No spam.</p>
              <form onSubmit={handleNewsletter} className="relative">
                <label htmlFor="newsletter-email" className="sr-only">Email</label>
                <input
                  id="newsletter-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={submitting}
                  className="h-11 w-full rounded-full bg-secondary pl-4 pr-12 text-sm text-foreground placeholder:text-muted-foreground focus:bg-card focus:outline-none focus:ring-[1.5px] focus:ring-foreground"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  aria-label="Subscribe"
                  className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-foreground text-background disabled:opacity-50"
                >
                  <ArrowRight className="size-4" strokeWidth={1.75} />
                </button>
              </form>
              {msg && (
                <p role="status" className={cn("text-[13px]", msg.type === "success" ? "text-live" : "text-destructive")}>{msg.text}</p>
              )}
            </div>

            <div className="flex flex-col gap-2.5">
              <p className="cw-label mb-1">Paperboxd</p>
              <Link href="/" className={link}>Home</Link>
              <button type="button" className={cn(link, "text-left")} onClick={() => setAboutOpen(true)}>About us</button>
              <Link href="/search" className={link}>Search</Link>
            </div>

            <div className="flex flex-col gap-2.5">
              <p className="cw-label mb-1">Project</p>
              <Link href="/case-studies" className={link}>Research</Link>
              <Link href="/faq" className={link}>FAQ</Link>
              <a href="mailto:hridyesh@paperboxd.in" className={link}>hridyesh@paperboxd.in</a>
            </div>

            <div className="flex flex-col gap-2.5">
              <p className="cw-label mb-1">Follow</p>
              <div className="flex gap-2">
                {SOCIALS.map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="grid size-9 place-items-center rounded-full text-muted-foreground shadow-[inset_0_0_0_1px_var(--input)] transition-colors hover:text-foreground hover:shadow-[inset_0_0_0_1px_var(--foreground)]"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={s.path} /></svg>
                  </a>
                ))}
                <a
                  href="https://www.instagram.com/hridyeshhhh/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="grid size-9 place-items-center rounded-full text-muted-foreground shadow-[inset_0_0_0_1px_var(--input)] transition-colors hover:text-foreground hover:shadow-[inset_0_0_0_1px_var(--foreground)]"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" ry="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" y1="6.5" x2="17.51" y2="6.5" /></svg>
                </a>
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-[13px] text-muted-foreground">
            <span>© {new Date().getFullYear()} Paperboxd, a <a href="https://thefaber.in" className="underline underline-offset-4 hover:text-foreground">thefaber</a> production</span>
            <nav aria-label="Legal" className="flex flex-wrap gap-5">
              <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
              <Link href="/terms" className="hover:text-foreground">Terms</Link>
              <a href="/privacy#6-cookies--local-storage" className="hover:text-foreground">Cookies</a>
            </nav>
            <span>Made for readers, in too many time zones.</span>
          </div>
        </div>
      </footer>

      <AboutUsDialog open={aboutOpen} onOpenChange={setAboutOpen} />
    </>
  );
}

// Footer that owns its own dialog state — for pages that don't need to dim the
// nav while a dialog is open (everything except the landing page).
export function WebFooter() {
  const [aboutOpen, setAboutOpen] = useState(false);
  return <LandingFooter aboutOpen={aboutOpen} setAboutOpen={setAboutOpen} />;
}
