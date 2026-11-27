"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { useIsMobile } from "@/hooks/use-media-query";
import { INBOX_CHANGED } from "@/components/ui/messages/message-parts";

// The phone dock, drawn like the app's (iOS CoverDock): a glass capsule of
// four tabs with a surface-2 pill under the current one, and search as its
// own glass circle. Icons are the canvas's 24-grid strokes; home, inbox, you
// and search use the same paths as the iOS Tab* assets.

const PATHS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  explore: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M15.5 8.5l-2 5-5 2 2-5z",
  inbox: "M21 3 3 10.5l7 3 3 7.5zM21 3 10 13.5",
  you: "M12 4a4 4 0 1 0 0 8 4 4 0 1 0 0-8M4 21a8 8 0 0 1 16 0",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14M20 20l-3.5-3.5",
};

function DockIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Pages that own the bottom edge themselves, or where navigation would get in the way. */
const HIDDEN_ON = ["/auth", "/choose-username", "/onboarding", "/fusion/", "/inbox"];

export function MobileDock() {
  const pathname = usePathname() ?? "";
  const { user, isAuthenticated } = useAuth();
  const isMobile = useIsMobile();
  const [unread, setUnread] = React.useState(0);
  // The edit-profile form sets data-edit-open on <body> while it's up.
  const [isEditOpen, setIsEditOpen] = React.useState(false);

  React.useEffect(() => {
    const check = () => setIsEditOpen(document.body.hasAttribute("data-edit-open"));
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { attributes: true, attributeFilter: ["data-edit-open"] });
    return () => observer.disconnect();
  }, []);

  const show = isMobile && isAuthenticated && !isEditOpen && !HIDDEN_ON.some((p) => pathname.startsWith(p));

  // Unread messages, polled like the desktop bar's badge.
  React.useEffect(() => {
    if (!show) return;
    const load = () =>
      fetch("/api/dm/conversations/badge")
        .then((r) => (r.ok ? r.json() : null))
        .then((b) => b && setUnread(b.unread ?? 0))
        .catch(() => {});
    load();
    const t = setInterval(() => !document.hidden && load(), 30_000);
    window.addEventListener("focus", load);
    window.addEventListener(INBOX_CHANGED, load);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", load);
      window.removeEventListener(INBOX_CHANGED, load);
    };
  }, [show]);

  if (!show) return null;

  const you = user?.username ? `/u/${user.username}` : "/profile";
  const tabs = [
    { label: "Home", href: "/", d: PATHS.home, on: pathname === "/" },
    { label: "Explore", href: "/feed", d: PATHS.explore, on: pathname.startsWith("/feed") },
    { label: "Inbox", href: "/inbox", d: PATHS.inbox, on: false, badge: unread },
    { label: "You", href: you, d: PATHS.you, on: pathname.startsWith(you) || pathname === "/profile" },
  ];

  return (
    <nav aria-label="Main" className="cw-dock md:hidden">
      <div className="cw-dock-bar cw-glass">
        {tabs.map((t) => (
          <Link
            key={t.label}
            href={t.href}
            className="cw-dock-item"
            aria-current={t.on ? "page" : undefined}
            aria-label={t.badge ? `${t.label}, ${t.badge} unread` : undefined}
            onClick={(e) => {
              // Home again scrolls back to the top instead of reloading.
              if (t.on && t.href === "/") {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
          >
            <span className="relative">
              <DockIcon d={t.d} />
              {t.badge ? <span className="cw-dock-badge">{t.badge > 99 ? "99+" : t.badge}</span> : null}
            </span>
            <span>{t.label}</span>
          </Link>
        ))}
      </div>
      <Link
        href="/search"
        className="cw-dock-circle cw-glass"
        aria-label="Search"
        aria-current={pathname.startsWith("/search") ? "page" : undefined}
      >
        <DockIcon d={PATHS.search} />
      </Link>
    </nav>
  );
}
