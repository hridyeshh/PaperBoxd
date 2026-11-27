"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { SearchModal } from "@/components/ui/features/search-modal";
import { ActivityPopover } from "@/components/ui/layout/activity-popover";
import { GeneralDiaryEditorDialog } from "@/components/ui/dialogs/general-diary-editor-dialog";
import { ThemeToggle } from "@/components/ui/features/theme-toggle";
import { Dropdown } from "@/components/ui/primitives/dropdown";
import { DeleteAccountDialog } from "@/components/ui/dialogs/delete-account-dialog";
import { SHELVES, ShelfSheet, type Shelf } from "@/components/ui/layout/shelf-sheet";
import BookLoader from "@/components/ui/features/book-loader";
import { PaperboxdLogo } from "@/components/ui/brand/paperboxd-logo";
import { cn, DEFAULT_AVATAR } from "@/lib/utils";
import { MessageCircle, Plus, SearchIcon } from "lucide-react";
import { INBOX_CHANGED } from "@/components/ui/messages/message-parts";
import { Header } from "@/components/ui/layout/header-with-search";
import { useIsMobile } from "@/hooks/use-media-query";
import { logoutAction } from "@/lib/auth/actions";
import { signOut } from "next-auth/react";
import { toast } from "sonner";

// Cover Wall top bar. Activity lives in the bell, lists on your profile's
// Lists tab; Search is the pill; You (your taste, your shelves) is the avatar.
const NAV_ITEMS = [
  { label: "Home",     href: "/" },
  { label: "Explore",  href: "/feed" },
];

/** The top bar: this desktop bar from md up, the phone bar below, so a page
 *  that renders only <HomeLayoutHeader /> still gets a bar on phones. */
export function HomeLayoutHeader() {
  const isMobile = useIsMobile();
  return isMobile ? <Header /> : <DesktopHeader />;
}

function DesktopHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated } = useAuth();

  const [hasNew, setHasNew] = React.useState(false);
  const [diaryOpen, setDiaryOpen] = React.useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = React.useState(false);
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = React.useState(false);
  const [isNavigatingToProfile, setIsNavigatingToProfile] = React.useState(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);
  const [openShelf, setOpenShelf] = React.useState<Shelf | null>(null);

  const avatar =
    user?.avatar_url && user.avatar_url.trim() !== "" ? user.avatar_url : DEFAULT_AVATAR;

  React.useEffect(() => {
    setIsNavigatingToProfile(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!isAuthenticated || !user?.username) return;
    const username = user.username;
    const lastViewed = localStorage.getItem(`activity_last_viewed_${username}`);
    const check = async () => {
      try {
        const url = lastViewed
          ? `/api/users/${encodeURIComponent(username)}/activities/check-new?lastViewed=${encodeURIComponent(lastViewed)}`
          : `/api/users/${encodeURIComponent(username)}/activities/check-new`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          setHasNew(data.hasNewActivities || false);
        }
      } catch { /* silent */ }
    };
    check();
    const t = setInterval(check, 30_000);
    return () => clearInterval(t);
  }, [isAuthenticated, user?.username, pathname]);

  // Messages badge. Polling, like the apps (docs/MESSAGES.md): on focus, every
  // 30s, and right away when the inbox reads or changes a chat.
  const [inbox, setInbox] = React.useState({ unread: 0, requests: 0 });
  React.useEffect(() => {
    if (!isAuthenticated) return;
    const load = () =>
      fetch("/api/dm/conversations/badge")
        .then((r) => (r.ok ? r.json() : null))
        .then((b) => b && setInbox({ unread: b.unread ?? 0, requests: b.requests ?? 0 }))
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
  }, [isAuthenticated]);

  const handleProfileClick = () => {
    if (!user?.username) return;
    const targetPath = `/u/${user.username}`;
    if (pathname !== targetPath) {
      setIsNavigatingToProfile(true);
      router.push(targetPath);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logoutAction();
      await signOut({ redirect: false });
    } catch { /* ignore */ }
    window.location.href = "/auth";
  };

  const handleCopyProfileLink = () => {
    if (user?.username) {
      navigator.clipboard.writeText(`${window.location.origin}/u/${user.username}`);
      toast.success("Profile link copied to clipboard");
      setIsProfileMenuOpen(false);
    }
  };

  return (
    <>
      {isNavigatingToProfile && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="text-sm text-muted-foreground">Loading profile…</div>
        </div>
      )}
      {isLoggingOut && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <BookLoader size="sm" speed="fast" loadingText="Signing out…" />
        </div>
      )}

      {/* ponytail: stays `fixed` (not sticky) so the 11 pages' existing mt-16/pt-16 offsets keep working. */}
      <header className="fixed inset-x-0 top-0 z-[100] hidden h-16 border-b border-border bg-background/85 backdrop-blur-[16px] backdrop-saturate-150 md:block">
        <div className="mx-auto flex h-full max-w-[1280px] items-center gap-[18px] px-8">
          <Link
            href="/"
            onClick={(e) => {
              if (pathname === "/") {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            className="text-foreground"
          >
            <PaperboxdLogo />
          </Link>

          <nav aria-label="Main" className="hidden gap-0.5 min-[960px]:flex">
            {NAV_ITEMS.map(({ label, href }) => {
              const isActive = href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "inline-flex h-10 items-center whitespace-nowrap rounded-full px-[13px] text-sm font-medium transition-colors duration-200",
                    isActive ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          <SearchModal>
            <button
              type="button"
              className={cn(
                "ml-auto hidden h-10 max-w-[400px] flex-[1_1_220px] items-center gap-3 rounded-full bg-secondary pl-[15px] pr-3 min-[960px]:flex",
                "text-sm text-muted-foreground transition-colors duration-200 hover:bg-surface-3",
              )}
            >
              <SearchIcon className="size-[18px] shrink-0" strokeWidth={1.75} />
              <span className="flex-1 truncate text-left">Search 4.8M titles…</span>
              <kbd className="rounded border border-border bg-background px-1.5 py-px font-mono text-[10px] leading-none">
                ⌘K
              </kbd>
            </button>
          </SearchModal>

          {/* ── Right: updates · write · you ── */}
          <div className="ml-auto flex items-center gap-2 min-[960px]:ml-0">
            {!isAuthenticated && (
              <>
                <ThemeToggle className="flex-shrink-0" />
                <Link href="/auth" className="cw-btn cw-btn-line">Sign in</Link>
                <Link href="/auth" className="cw-btn cw-btn-ink">Join free</Link>
              </>
            )}

            {isAuthenticated && (
              <Link
                href="/inbox"
                aria-label={inbox.unread ? `Messages, ${inbox.unread} unread` : "Messages"}
                title="Messages"
                className={cn(
                  "relative grid size-10 place-items-center rounded-full transition-colors hover:bg-secondary",
                  pathname.startsWith("/inbox") ? "bg-secondary text-foreground" : "text-foreground/80",
                )}
              >
                <MessageCircle className="size-5" strokeWidth={1.75} />
                {inbox.unread > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 font-mono text-[10px] font-semibold text-primary-foreground ring-2 ring-background">
                    {inbox.unread > 99 ? "99+" : inbox.unread}
                  </span>
                ) : inbox.requests > 0 ? (
                  <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-foreground ring-2 ring-background" />
                ) : null}
              </Link>
            )}

            {isAuthenticated && (
              <ActivityPopover
                username={user?.username || ""}
                hasNewActivities={hasNew}
                onOpen={() => setHasNew(false)}
                variant="bell"
              />
            )}

            {isAuthenticated && user?.username && (
              <button
                type="button"
                aria-label="Write a diary entry"
                onClick={() => setDiaryOpen(true)}
                className="grid size-11 place-items-center rounded-full bg-primary text-primary-foreground transition-[transform,box-shadow] duration-[120ms] hover:shadow-[0_10px_26px_-12px_rgb(17_17_16/.65)] active:scale-[.97]"
              >
                <Plus className="size-[18px]" strokeWidth={1.75} />
              </button>
            )}

            {isAuthenticated && (
              <Dropdown.Root isOpen={isProfileMenuOpen} onOpenChange={setIsProfileMenuOpen}>
                <Dropdown.Trigger
                  aria-label="Profile menu"
                  aria-haspopup="menu"
                  aria-expanded={isProfileMenuOpen}
                  disabled={isNavigatingToProfile}
                  className="ml-1 size-8 overflow-hidden p-0"
                >
                  <Image
                    src={avatar}
                    alt=""
                    width={32}
                    height={32}
                    draggable={false}
                    className="size-full rounded-full object-cover pointer-events-none"
                  />
                </Dropdown.Trigger>
                <Dropdown.Popover align="end">
                  <Dropdown.Menu>
                    <Dropdown.Item label="View profile" onClick={handleProfileClick} />
                    <Dropdown.Separator />
                    {SHELVES.map((s) => (
                      <Dropdown.Item key={s.type} label={s.label} onClick={() => setOpenShelf(s)} />
                    ))}
                    <Dropdown.Item label="Your lists" onClick={() => user?.username && router.push(`/u/${encodeURIComponent(user.username)}?tab=Lists`)} />
                    <Dropdown.Separator />
                    <div className="flex items-center justify-between gap-3 px-3.5 py-1 text-sm font-medium">
                      Dark mode
                      <ThemeToggle />
                    </div>
                    <Dropdown.Item label="Copy profile link" onClick={handleCopyProfileLink} />
                    <Dropdown.Item
                      label="Log out"
                      onClick={() => { handleLogout(); setIsProfileMenuOpen(false); }}
                    />
                    <Dropdown.Item
                      label="Delete account"
                      onClick={() => { setIsDeleteAccountOpen(true); setIsProfileMenuOpen(false); }}
                      className="text-destructive focus:text-destructive"
                    />
                  </Dropdown.Menu>
                </Dropdown.Popover>
              </Dropdown.Root>
            )}
          </div>
        </div>
      </header>

      {isAuthenticated && user?.username && (
        <GeneralDiaryEditorDialog
          open={diaryOpen}
          onOpenChange={setDiaryOpen}
          username={user.username}
        />
      )}

      {openShelf && user?.username && (
        <ShelfSheet shelf={openShelf} username={user.username} onClose={() => setOpenShelf(null)} />
      )}

      {isAuthenticated && (
        <DeleteAccountDialog
          open={isDeleteAccountOpen}
          onOpenChange={setIsDeleteAccountOpen}
        />
      )}
    </>
  );
}
