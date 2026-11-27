"use client";

import Image from "next/image";
import Link from "next/link";
import React from "react";
import { LinkIcon, Trash2 } from "lucide-react";
import { GeneralDiaryEditorDialog } from "@/components/ui/dialogs/general-diary-editor-dialog";
import BookLoader from "@/components/ui/features/book-loader";
import { PaperboxdLogo } from "@/components/ui/brand/paperboxd-logo";
import { useAuth } from "@/components/providers/auth-provider";
import { logoutAction } from "@/lib/auth/actions";
import { signOut } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import { cn, DEFAULT_AVATAR } from "@/lib/utils";
import { ThemeToggle } from "@/components/ui/features/theme-toggle";
import { Dropdown } from "@/components/ui/primitives/dropdown";
import { DeleteAccountDialog } from "@/components/ui/dialogs/delete-account-dialog";
import { ActivityPopover } from "@/components/ui/layout/activity-popover";
import { toast } from "sonner";

// The mobile top bar. Every page renders this only when useIsMobile() is true
// and <HomeLayoutHeader /> on desktop, so there's no desktop layout here.
// Cover Wall: mark + Geist wordmark, ink on paper, same tokens as the desktop bar.

interface HeaderProps {
  profileButtonLabel?: string;
  onProfileButtonClick?: () => void;
  profileMenuOpen?: boolean;
  /** Kept for API compatibility; the bar is always the minimal mobile one. */
  minimalMobile?: boolean;
  className?: string;
}

export function Header({
  profileButtonLabel,
  onProfileButtonClick,
  profileMenuOpen,
  className,
}: HeaderProps) {
  const [internalProfileMenuOpen, setInternalProfileMenuOpen] = React.useState(false);
  const [isNavigatingToProfile, setIsNavigatingToProfile] = React.useState(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = React.useState(false);
  const [hasNewActivities, setHasNewActivities] = React.useState(false);
  const [writeOpen, setWriteOpen] = React.useState(false);
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // Check for new friend activities periodically
  React.useEffect(() => {
    if (!isAuthenticated || !user?.username) {
      setHasNewActivities(false);
      return;
    }

    const username = user.username;

    const lastViewed = localStorage.getItem(`activity_last_viewed_${username}`);

    const checkNewActivities = async () => {
      try {
        const url = lastViewed
          ? `/api/users/${encodeURIComponent(username)}/activities/check-new?lastViewed=${encodeURIComponent(lastViewed)}`
          : `/api/users/${encodeURIComponent(username)}/activities/check-new`;
        const response = await fetch(url);
        if (response.ok) {
          const data = await response.json();
          setHasNewActivities(data.hasNewActivities || false);
        }
      } catch (error) {
        console.warn("Failed to check for new activities:", error);
      }
    };

    // Throttle the immediate check: skip if we fired within the last 10 seconds
    // (prevents 429s when the user refreshes rapidly)
    const THROTTLE_KEY = `activity_last_check_${username}`;
    const lastCheck = Number(sessionStorage.getItem(THROTTLE_KEY) ?? 0);
    const now = Date.now();
    if (now - lastCheck > 10_000) {
      sessionStorage.setItem(THROTTLE_KEY, String(now));
      checkNewActivities();
    }

    const interval = setInterval(checkNewActivities, 30000);
    return () => clearInterval(interval);
  }, [isAuthenticated, user?.username, pathname]);

  const avatarSrc = user?.avatar_url && user.avatar_url.trim() !== "" ? user.avatar_url : DEFAULT_AVATAR;
  const profileLabel = profileButtonLabel ?? "Open profile menu";
  const isProfileMenuOpen = profileMenuOpen ?? internalProfileMenuOpen;

  const handleProfileMenuOpenChange = (nextOpen: boolean) => {
    if (profileMenuOpen === undefined) setInternalProfileMenuOpen(nextOpen);
  };

  const handleProfileClick = () => {
    if (isAuthenticated) {
      setIsNavigatingToProfile(true);
      // Prefetch profile data if not already cached
      if (user?.username) {
        const cacheKey = `profile_${user.username}`;
        if (!sessionStorage.getItem(cacheKey)) {
          fetch(`/api/users/${encodeURIComponent(user.username)}`)
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
              if (!data?.user) return;
              try {
                sessionStorage.setItem(cacheKey, JSON.stringify({
                  data: {
                    username: data.user.username,
                    name: data.user.name,
                    avatar: data.user.avatar,
                    email: data.user.email,
                    bio: data.user.bio,
                    pronouns: data.user.pronouns || [],
                    links: data.user.links || [],
                    gender: data.user.gender,
                    isPublic: data.user.isPublic,
                    birthday: data.user.birthday,
                  },
                  timestamp: Date.now(),
                }));
              } catch {
                // Storage quota exceeded
              }
            })
            .catch(() => {});
        }
      }
      // Small delay to allow prefetch to start, then navigate to /u/[username]
      setTimeout(() => {
        window.location.href = user?.username ? `/u/${user.username}` : "/profile";
      }, 50);
    } else {
      window.location.href = "/auth";
    }
    onProfileButtonClick?.();
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logoutAction();
      await signOut({ redirect: false });
    } catch {
      // ignore errors, navigate anyway
    }
    window.location.href = "/auth";
  };

  return (
    <>
      {isNavigatingToProfile && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <BookLoader size="sm" speed="fast" loadingText="Loading profile..." />
        </div>
      )}
      {isLoggingOut && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <BookLoader size="sm" speed="fast" loadingText="Signing out..." />
        </div>
      )}
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-[100] w-full border-b border-border bg-background/85 backdrop-blur-[16px] backdrop-saturate-150",
          className,
        )}
      >
        <nav className="mx-auto flex h-14 w-full items-center justify-between gap-2 px-4">
          <Link
            href="/"
            aria-label="Paperboxd home"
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
          <div className="flex items-center gap-1">
            {isAuthenticated && (
              // Write lives here on phones; the dock is navigation only, as in the app.
              <button
                type="button"
                onClick={() => setWriteOpen(true)}
                aria-label="Write a thought"
                className="grid size-9 place-items-center rounded-full text-foreground transition-colors hover:bg-[var(--surface-2)] active:bg-[var(--surface-2)]"
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 20h4L19 9a2.83 2.83 0 0 0-4-4L4 16zM13.5 6.5l4 4" />
                </svg>
              </button>
            )}
            {isAuthenticated && (
              <ActivityPopover
                username={user?.username || ""}
                hasNewActivities={hasNewActivities}
                onOpen={() => setHasNewActivities(false)}
                variant="bell"
              />
            )}
            <ThemeToggle />
            {isAuthenticated ? (
              <Dropdown.Root isOpen={isProfileMenuOpen} onOpenChange={handleProfileMenuOpenChange}>
                <Dropdown.Trigger
                  aria-label={profileLabel}
                  aria-haspopup="menu"
                  aria-expanded={isProfileMenuOpen}
                  disabled={isNavigatingToProfile}
                  className="ml-1 grid size-9 place-items-center rounded-full"
                  onClick={onProfileButtonClick}
                >
                  <Image
                    src={avatarSrc}
                    alt=""
                    width={32}
                    height={32}
                    className={cn("size-8 rounded-full object-cover ring-1 ring-border transition-shadow", isProfileMenuOpen && "ring-2 ring-foreground")}
                  />
                </Dropdown.Trigger>
                <Dropdown.Popover align="end">
                  <Dropdown.Menu>
                    <Dropdown.Item
                      label="View profile"
                      onClick={() => {
                        handleProfileClick();
                        setInternalProfileMenuOpen(false);
                      }}
                    />
                    <Dropdown.Separator />
                    <Dropdown.Item
                      label="Share profile link"
                      icon={LinkIcon}
                      onClick={async () => {
                        if (user?.username) {
                          try {
                            await navigator.clipboard.writeText(`${window.location.origin}/u/${user.username}`);
                            toast.success("Profile link copied to clipboard!");
                          } catch (err) {
                            console.error("Failed to copy profile link:", err);
                            toast.error("Failed to copy profile link");
                          }
                        }
                        setInternalProfileMenuOpen(false);
                      }}
                    />
                    <Dropdown.Separator />
                    <Dropdown.Item
                      label="Delete account"
                      icon={Trash2}
                      onClick={() => {
                        setIsDeleteAccountOpen(true);
                        setInternalProfileMenuOpen(false);
                      }}
                      className="text-destructive hover:text-destructive focus:text-destructive [&_svg]:text-destructive"
                    />
                    <Dropdown.Separator />
                    <Dropdown.Item label="Log out" onClick={handleLogout} />
                  </Dropdown.Menu>
                </Dropdown.Popover>
              </Dropdown.Root>
            ) : (
              <button type="button" onClick={() => router.push("/auth")} className="cw-btn cw-btn-ink cw-btn-sm ml-1">
                Sign in
              </button>
            )}
          </div>
        </nav>
      </header>
      {isAuthenticated && (
        <DeleteAccountDialog open={isDeleteAccountOpen} onOpenChange={setIsDeleteAccountOpen} />
      )}
      {isAuthenticated && user?.username && (
        <GeneralDiaryEditorDialog open={writeOpen} onOpenChange={setWriteOpen} username={user.username} />
      )}
    </>
  );
}
