"use client";

import Image from "next/image";
import Link from "next/link";
import * as React from "react";
import { Link2, Share, Share2 } from "lucide-react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { toast } from "sonner";

import { useAuth } from "@/components/providers/auth-provider";
import { Header } from "@/components/ui/layout/header-with-search";
import { HomeLayoutHeader } from "@/components/ui/layout/home-layout-header";
import { Dropdown } from "@/components/ui/primitives/dropdown";
import { EditProfileForm, defaultProfile, type EditableProfile } from "@/components/ui/forms/edit-profile-form";
import { FollowRequestsPanel } from "@/components/ui/features/follow-requests-panel";
import { ReadingIdentity } from "@/components/ui/profile/reading-identity";
import { TasteDashboard } from "@/components/ui/profile/taste-dashboard";
import { LevelChip, getLevelName, xpAtLevelStart } from "@/components/ui/profile/level-chip";
import { TopFour } from "@/components/ui/profile/top-four";
import { FinishedSection, LikedSection, WallSection, type WallBook } from "@/components/ui/profile/profile-shelves";
import { ListsSection, type ProfileList } from "@/components/ui/profile/profile-lists";
import { ProfileSkeleton } from "@/components/ui/profile/profile-skeleton";
import { avatarBg } from "@/components/ui/book/social-proof";
import { Cover } from "@/components/ui/shared/cover";
import { EmptyState } from "@/components/ui/shared/empty-state";
import { Spinner } from "@/components/ui/shared/spinner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/primitives/dialog";
import { cn, DEFAULT_AVATAR, DEFAULT_COVER } from "@/lib/utils";
import {
  type BookshelfBook,
  type LikedBook,
  type TbrBook,
  type ProfileBook,
} from "@/lib/mock/profileBooks";
import { DiaryEntryDialog } from "@/components/ui/dialogs/diary-entry-dialog";
import { ThoughtRow } from "@/components/ui/profile/thought-row";
import { type Thought } from "@/lib/thoughts";
import { useIsMobile } from "@/hooks/use-media-query";
import { SignupGate } from "@/components/ui/dialogs/signup-gate";

const TABS = ["Finished", "Wall", "Liked", "Lists", "Thoughts", "Taste"] as const;
type Tab = (typeof TABS)[number];
// `?tab=` keys from before the Cover Wall rebuild still land somewhere sensible:
// home links use Bookshelf and Diary, and Activity was the TBR tab.
const LEGACY_TABS: Record<string, Tab> = {
  Overview: "Finished",
  Favourites: "Finished",
  Bookshelf: "Finished",
  Diary: "Thoughts",
  Activity: "Wall",
};
const tabFromParam = (v: string | null): Tab | null =>
  !v ? null : (TABS as readonly string[]).includes(v) ? (v as Tab) : LEGACY_TABS[v] ?? null;
const THOUGHTS_PAGE = 15;

/** ISO string for a date-ish value, or undefined when it doesn't parse. */
const isoOrUndefined = (v?: string | Date | null) => {
  if (!v) return undefined;
  const d = new Date(v);
  return isNaN(d.getTime()) ? undefined : d.toISOString();
};

// One shape for lists from the profile route (bookCount) and the lists route (booksCount).
type ListFromAPI = {
  _id?: { toString(): string } | string;
  id?: string;
  title?: string;
  description?: string;
  books?: ProfileList["books"];
  bookCount?: number;
  booksCount?: number;
  isPublic?: boolean;
  updatedAt?: string | Date;
  createdAt?: string | Date;
};
function toReadingList(list: ListFromAPI, idx: number): ProfileList {
  const updated = new Date(list.updatedAt || list.createdAt || Date.now());
  const days = Math.floor((Date.now() - updated.getTime()) / 86_400_000);
  const updatedAgo = isNaN(days)
    ? ""
    : days <= 0
    ? "Today"
    : days < 7
    ? `${days}d`
    : days < 30
    ? `${Math.floor(days / 7)}w`
    : days < 365
    ? `${Math.floor(days / 30)}mo`
    : `${Math.floor(days / 365)}y`;
  const books = Array.isArray(list.books) ? list.books : [];
  return {
    id: list.id || list._id?.toString() || `list-${idx}`,
    title: list.title || "Untitled List",
    booksCount: list.bookCount ?? list.booksCount ?? books.length,
    updatedAgo,
    cover: "",
    description: list.description,
    books: books.slice(0, 4),
    isPublic: list.isPublic,
  };
}

type UserListItem = {
  id: string;
  username: string;
  name: string;
  avatar?: string;
};

function FollowersFollowingDialog({
  type,
  username,
  count,
  isAuthenticated,
}: {
  type: "followers" | "following";
  username: string;
  count: number;
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [authPromptOpen, setAuthPromptOpen] = React.useState(false);
  const [users, setUsers] = React.useState<UserListItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const fetchUsers = React.useCallback(() => {
    if (!isAuthenticated || !username) return;

    // Reset state when opening
    setUsers([]);
    setError(null);
    setIsLoading(true);

    // Fetch the list
    fetch(`/api/users/${encodeURIComponent(username)}/${type}`)
      .then((res) => {
        if (!res.ok) {
          if (res.status === 401) {
            setError("Please sign in to view this list");
          } else if (res.status === 403) {
            setError("Access denied");
          } else {
            setError(`Failed to load list (${res.status})`);
          }
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data) {
          const raw = Array.isArray(data.users)
            ? data.users
            : Array.isArray((data as Record<string, unknown>)[type])
              ? ((data as Record<string, unknown>)[type] as UserListItem[])
              : [];
          const usersList: UserListItem[] = raw.map((u: UserListItem & { avatar_url?: string }) => ({
            id: u.id,
            username: u.username,
            name: u.name ?? "",
            avatar: u.avatar_url ?? u.avatar,
          }));
          console.log(`[FollowersFollowingDialog] ${type} fetched:`, usersList);
          setUsers(usersList);
        } else {
          console.log(`[FollowersFollowingDialog] ${type} no data`);
          setUsers([]);
        }
      })
      .catch((err) => {
        console.error(`[FollowersFollowingDialog] Failed to fetch ${type}:`, err);
        setError("Failed to load list");
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [username, type, isAuthenticated]);

  const handleOpenChange = React.useCallback((newOpen: boolean) => {
    setOpen(newOpen);
    if (newOpen && isAuthenticated) {
      // Fetch when dialog opens
      fetchUsers();
    } else if (!newOpen) {
      // Reset when closing
      setUsers([]);
      setError(null);
      setIsLoading(false);
    }
  }, [isAuthenticated, fetchUsers]);

  const handleClick = React.useCallback(() => {
    if (!isAuthenticated) {
      setAuthPromptOpen(true);
      return;
    }
    setOpen(true);
    // Trigger fetch when clicking
    fetchUsers();
  }, [isAuthenticated, fetchUsers]);

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="text-left"
      >
        <b>{count.toLocaleString()}</b> {type === "followers" && count === 1 ? "follower" : type}
      </button>
      <SignupGate open={authPromptOpen} onOpenChange={setAuthPromptOpen} />
      {isAuthenticated && (
        <Dialog open={open} onOpenChange={handleOpenChange}>
          <DialogContent className="max-w-md max-h-[80vh] overflow-hidden flex flex-col">
            <DialogHeader>
              <DialogTitle className="capitalize">{type}</DialogTitle>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto px-1">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Spinner className="size-6 text-muted-foreground" />
                </div>
              ) : error ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <p className="text-sm text-muted-foreground">{error}</p>
                </div>
              ) : users.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <p className="text-sm text-muted-foreground">No {type} yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {users.map((user) => (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        try {
                          router.push(`/u/${encodeURIComponent(user.username)}`);
                        } catch (error) {
                          console.error("Error navigating to user profile:", error);
                        }
                      }}
                      className="flex w-full items-center gap-3 rounded-lg p-3 text-left hover:bg-muted/50 transition-colors"
                    >
                      <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-full bg-muted">
                        <Image
                          src={user.avatar || DEFAULT_AVATAR}
                          alt={user.username}
                          fill
                          className="object-cover"
                          sizes="48px"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">{user.username}</p>
                        <p className="text-xs text-muted-foreground truncate">{user.name}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function AuthRequiredBanner({ onSignIn }: { onSignIn: () => void }) {
  return (
    <EmptyState
      className="mt-8"
      title="Sign in to explore this profile"
      description="You can preview the basics, but you’ll need to sign in to browse shelves, thoughts and lists."
      actionLabel="Sign in or create account"
      onAction={onSignIn}
    />
  );
}

type DiaryEntry = Thought;

function DiarySection({
  entries,
  isOwnProfile,
  username,
  onRefresh,
}: {
  entries: DiaryEntry[];
  isOwnProfile: boolean;
  username: string;
  onRefresh?: () => void | Promise<void>;
}) {
  const [open, setOpen] = React.useState<{ thought: Thought; compose: boolean } | null>(null);
  const [limit, setLimit] = React.useState(THOUGHTS_PAGE);

  if (entries.length === 0) {
    return (
      <EmptyState
        className="mt-8"
        title={isOwnProfile ? "Write your first thought" : "No thoughts yet"}
        description={
          isOwnProfile
            ? "A line about what a book did to you is worth more later than you think. Open any book and write."
            : "This reader hasn’t shared any thoughts yet."
        }
        actionLabel={isOwnProfile ? "Find a book" : undefined}
        actionHref={isOwnProfile ? "/search" : undefined}
      />
    );
  }

  return (
    <>
      <div className="cw-fadeUp mt-4 max-w-[820px]">
        {entries.slice(0, limit).map((thought) => (
          <ThoughtRow
            // A reposted thought can sit next to the original on the same page.
            key={`${thought.id}-${thought.repostedBy ? "repost" : "own"}`}
            thought={thought}
            onOpen={(t) => setOpen({ thought: t, compose: false })}
            onContinue={(t) => setOpen({ thought: t, compose: true })}
            onChange={() => onRefresh?.()}
          />
        ))}
        {entries.length > limit && (
          <button type="button" className="cw-btn cw-btn-line mt-8" onClick={() => setLimit((n) => n + THOUGHTS_PAGE)}>
            Show more · <span className="cw-num">{entries.length - limit}</span>
          </button>
        )}
      </div>

      {open && (
        <DiaryEntryDialog
          open
          onOpenChange={(o) => !o && setOpen(null)}
          entry={open.thought}
          username={open.thought.authorUsername || username}
          focusComposer={open.compose}
          onLikeChange={() => onRefresh?.()}
          onDelete={() => {
            setOpen(null);
            onRefresh?.();
          }}
        />
      )}
    </>
  );
}

export default function UserProfilePage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const isMobile = useIsMobile();
  const username = typeof params.username === "string" ? params.username : null;

  const [activeTab, setActiveTab] = React.useState<Tab>(() => tabFromParam(searchParams.get("tab")) ?? "Finished");
  const [profileData, setProfileData] = React.useState<EditableProfile | null>(null);
  const [activeUsername, setActiveUsername] = React.useState(username || defaultProfile.username);
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [isSavingProfile, setIsSavingProfile] = React.useState(false);
  const [profileSaveError, setProfileSaveError] = React.useState<string | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = React.useState(true);
  // Store original profile data when edit form opens to restore on cancel
  const originalProfileDataRef = React.useRef<EditableProfile | null>(null);

  // Book collections from API
  const [favoriteBooks, setFavoriteBooks] = React.useState<ProfileBook[]>([]);
  const [bookshelfBooks, setBookshelfBooks] = React.useState<BookshelfBook[]>([]);
  // Go's own count of finished books. The array above is capped at 100 by the
  // profile route, so it cannot be used as a stat.
  const [booksReadTotal, setBooksReadTotal] = React.useState(0);
  // Go's total of pages logged (finished books + progress); 0 hides the stat.
  const [pagesReadTotal, setPagesReadTotal] = React.useState(0);
  const [joinedAt, setJoinedAt] = React.useState<string | null>(null);
  const [likedBooks, setLikedBooks] = React.useState<LikedBook[]>([]);
  const [tbrBooks, setTbrBooks] = React.useState<WallBook[]>([]);
  const [readingLists, setReadingLists] = React.useState<ProfileList[]>([]);
  const [diaryEntries, setDiaryEntries] = React.useState<DiaryEntry[]>([]);

  // Leaderboard/XP stats (own profile only)
  const [leaderboardStats, setLeaderboardStats] = React.useState<{
    total_xp?: number;
    level?: number;
    level_name?: string;
    current_streak?: number;
    books_read?: number;
    thoughts?: number;
    xp_rank?: number | null;
  } | null>(null);

  // Cookie-based streak (own profile only, more accurate than Go backend streak)
  const [cookieStreak, setCookieStreak] = React.useState<number | null>(null);

  // Thoughts tab: the reader's thoughts and reposts, already newest-first from Go.
  const fetchDiaryEntries = React.useCallback(async (username: string) => {
    try {
      const response = await fetch(`/api/users/${encodeURIComponent(username)}/thoughts?limit=50`);
      if (response.ok) {
        const data = (await response.json()) as { thoughts?: Thought[] };
        setDiaryEntries(Array.isArray(data.thoughts) ? data.thoughts : []);
      }
    } catch (error) {
      console.error("Error fetching thoughts:", error);
    }
  }, []);

  // Refresh diary entries when Diary tab is activated
  React.useEffect(() => {
    if (activeTab === "Thoughts" && activeUsername) {
      fetchDiaryEntries(activeUsername);
    }
  }, [activeTab, activeUsername, fetchDiaryEntries]);

  // Social counts from API
  const [followersCount, setFollowersCount] = React.useState(0);
  const [followingCount, setFollowingCount] = React.useState(0);

  // Follow state
  const [isFollowing, setIsFollowing] = React.useState(false);
  // Private-profile state: canView is false when the owner has locked the
  // account and the viewer is neither the owner nor an approved follower.
  const [canView, setCanView] = React.useState(true);
  const [hasRequested, setHasRequested] = React.useState(false);
  const [isFollowLoading, setIsFollowLoading] = React.useState(false);

  // Auth prompt state
  const [authPromptOpen, setAuthPromptOpen] = React.useState(false);

  const { user, isAuthenticated, isLoading: authLoading } = useAuth();

  // Follow ?tab= changes. Activity (the old TBR tab) always meant the
  // signed-in reader's own profile, so it still redirects there.
  React.useEffect(() => {
    const raw = searchParams.get("tab");
    if (raw === "Activity" && isAuthenticated && user?.username && activeUsername !== user.username) {
      try {
        router.push(`/u/${encodeURIComponent(user.username)}?tab=Activity`);
      } catch (error) {
        console.error("Failed to navigate to Activity tab:", error);
      }
      return;
    }
    const tab = tabFromParam(raw);
    if (tab) setActiveTab(tab);
  }, [searchParams, isAuthenticated, user?.username, activeUsername, router]);

  // Track which username we've loaded to prevent duplicate loads
  const loadedUsernameRef = React.useRef<string | null>(null);

  // Update activeUsername when URL params change
  React.useEffect(() => {
    if (username) {
      setActiveUsername(username);
    }
  }, [username]);

  // Load profile data
  React.useEffect(() => {
    // Wait for auth to initialize
    if (authLoading) {
      return; // Wait for auth to load
    }

    if (!activeUsername) {
      setIsLoadingProfile(false);
      return;
    }

    // Load profile data if we haven't loaded it for this username yet
    if (loadedUsernameRef.current !== activeUsername) {
      loadedUsernameRef.current = activeUsername;
      setIsLoadingProfile(true);

      console.log(`[Profile] Loading profile for username: ${activeUsername}`);

      // Check sessionStorage for cached profile data
      const cacheKey = `profile_${activeUsername}`;
      const cachedData = typeof window !== "undefined" ? sessionStorage.getItem(cacheKey) : null;

      if (cachedData) {
        try {
          const parsed = JSON.parse(cachedData);
          const cacheTime = parsed.timestamp || 0;
          const now = Date.now();
          // Use cache if less than 30 seconds old
          if (now - cacheTime < 30000) {
            setProfileData(parsed.data);
            setIsLoadingProfile(false);
            // Still fetch fresh data in background
          }
        } catch {
          // Invalid cache, continue with fetch
        }
      }

      // Load profile data for the requested username
      fetch(`/api/users/${encodeURIComponent(activeUsername)}`)
        .then((res) => {
          if (!res.ok) {
            if (res.status === 404) {
              console.warn(`User not found: ${activeUsername}`);
              return null;
            }
            if (res.status === 429 || res.status === 503) {
              console.warn(`Profile fetch rate-limited (${res.status}), falling back to cache`);
              try {
                const raw = typeof window !== "undefined"
                  ? localStorage.getItem(`pb_profile_full_${activeUsername}`)
                  : null;
                if (raw) {
                  const cached = JSON.parse(raw) as { user: unknown; ts: number };
                  if (cached?.user) return { user: cached.user, _fromCache: true as const };
                }
              } catch { /* ignore */ }
              return null;
            }
            throw new Error(`Failed to fetch profile: ${res.status}`);
          }
          return res.json();
        })
        .then((data) => {
          if (data?.user) {
            console.log("[Profile] Received user data:", data.user);
            console.log(`[Profile] Received user data for: ${data.user.username}`);
            console.log(`[Profile] Avatar from API:`, data.user.avatar ? `"${data.user.avatar.substring(0, 100)}..."` : 'null/undefined');
            console.log(`[Profile] Default avatar:`, DEFAULT_AVATAR ? `"${DEFAULT_AVATAR.substring(0, 50)}..."` : 'null/undefined');

            const avatarValue = data.user.avatar || DEFAULT_AVATAR;
            console.log(`[Profile] Final avatar value:`, avatarValue ? `"${avatarValue.substring(0, 100)}..."` : 'null/undefined');
            console.log(`[Profile] Avatar type:`, typeof avatarValue);
            console.log(`[Profile] Avatar length:`, avatarValue ? avatarValue.length : 0);

            const profile = {
              username: data.user.username || defaultProfile.username,
              name: data.user.name || defaultProfile.name,
              birthday: data.user.birthday ? new Date(data.user.birthday).toISOString().split("T")[0] : defaultProfile.birthday,
              email: data.user.email || defaultProfile.email,
              bio: data.user.bio || defaultProfile.bio,
              pronouns: Array.isArray(data.user.pronouns) ? data.user.pronouns : defaultProfile.pronouns,
              links: Array.isArray(data.user.links) ? data.user.links.join(", ") : (data.user.links || defaultProfile.links),
              gender: data.user.gender || defaultProfile.gender,
              isPublic: typeof data.user.isPublic === "boolean" ? data.user.isPublic : defaultProfile.isPublic,
              avatar: avatarValue,
            };
            setCanView(data.user.canView !== false);
            setHasRequested(data.user.hasRequested === true);
            console.log(`[Profile] Setting profile data with avatar:`, profile.avatar ? `"${profile.avatar.substring(0, 100)}..."` : 'missing');
            setProfileData(profile);
            setBooksReadTotal(
              typeof data.user.booksReadTotal === "number"
                ? data.user.booksReadTotal
                : typeof data.user.totalBooksRead === "number"
                ? data.user.totalBooksRead
                : 0,
            );
            setJoinedAt(typeof data.user.createdAt === "string" ? data.user.createdAt : null);
            setPagesReadTotal(typeof data.user.totalPagesRead === "number" ? data.user.totalPagesRead : 0);

            type BookFromAPI = {
              bookId?: { toString(): string } | string;
              _id?: { toString(): string } | string;
              title?: string;
              author?: string;
              cover?: string;
              mood?: string;
              slug?: string;
              isbndbId?: string;
              openLibraryId?: string;
              finishedOn?: string | Date;
              format?: string;
              rating?: number;
              thoughts?: string;
              reason?: string;
              addedOn?: string | Date;
              urgency?: string;
              whyNow?: string;
              pagesRead?: number; // Reading progress from API
              progressUpdatedAt?: string | Date;
              categories?: string[];
            };
            // Transform and set book collections from API
            // Favorite books ("Books that … loves" carousel)
            const transformedFavoriteBooks: ProfileBook[] = Array.isArray(data.user.favoriteBooks)
              ? data.user.favoriteBooks.map((book: BookFromAPI, idx: number) => ({
                id: book.bookId?.toString() || book._id?.toString() || `fav-${idx}`,
                title: book.title || "Unknown Title",
                author: book.author || "Unknown Author",
                cover: book.cover || DEFAULT_COVER,
                mood: book.mood,
                slug: book.slug,
                bookId: book.bookId?.toString() || book._id?.toString(),
                isbndbId: book.isbndbId,
                openLibraryId: book.openLibraryId,
              }))
              : [];
            setFavoriteBooks(transformedFavoriteBooks);

            // Bookshelf books - sort by finishedOn date (newest first)
            const transformedBookshelf: BookshelfBook[] = Array.isArray(data.user.bookshelf)
              ? data.user.bookshelf
                .map((book: BookFromAPI, idx: number) => ({
                  id: book.bookId?.toString() || book._id?.toString() || `shelf-${idx}`,
                  title: book.title || "Unknown Title",
                  author: book.author || "Unknown Author",
                  cover: book.cover || DEFAULT_COVER,
                  mood: book.mood,
                  slug: book.slug,
                  finishedOn: book.finishedOn ? (typeof book.finishedOn === 'string' ? book.finishedOn : new Date(book.finishedOn).toISOString()) : "",
                  format: book.format,
                  rating: book.rating,
                  thoughts: book.thoughts,
                  // Feeds the "reads mostly …" line.
                  categories: book.categories,
                }))
                .sort((a: BookshelfBook, b: BookshelfBook) => {
                  // Sort by finishedOn date in descending order (newest first)
                  const aDate = a.finishedOn ? new Date(a.finishedOn) : new Date(0);
                  const bDate = b.finishedOn ? new Date(b.finishedOn) : new Date(0);
                  return bDate.getTime() - aDate.getTime();
                })
              : [];
            setBookshelfBooks(transformedBookshelf);

            // Liked books
            const transformedLiked: LikedBook[] = Array.isArray(data.user.likedBooks)
              ? data.user.likedBooks.map((book: BookFromAPI, idx: number) => ({
                id: book.bookId?.toString() || book._id?.toString() || `liked-${idx}`,
                title: book.title || "Unknown Title",
                author: book.author || "Unknown Author",
                cover: book.cover || DEFAULT_COVER,
                mood: book.mood,
                slug: book.slug,
                reason: book.reason,
              }))
              : [];
            setLikedBooks(transformedLiked);

            // TBR books
            const transformedTbr: WallBook[] = Array.isArray(data.user.tbrBooks)
              ? data.user.tbrBooks.map((book: BookFromAPI, idx: number) => ({
                  id: book.bookId?.toString() || book._id?.toString() || `tbr-${idx}`,
                  bookId: book.bookId?.toString() || book._id?.toString(),
                  slug: book.slug,
                  isbndbId: book.isbndbId,
                  openLibraryId: book.openLibraryId,
                  title: book.title || "Unknown Title",
                  author: book.author || "Unknown Author",
                  cover: book.cover || DEFAULT_COVER,
                  mood: book.mood,
                  addedOn: book.addedOn
                    ? `Added ${new Date(book.addedOn).toLocaleDateString("en-US", { month: "short", year: "numeric" })}`
                    : "Added",
                  urgency: book.urgency,
                  whyNow: book.whyNow,
                  pagesRead: book.pagesRead || 0,
                  addedAt: isoOrUndefined(book.addedOn),
                }))
              : [];
            setTbrBooks(transformedTbr);

            // Sync TBR books from Go backend (source of truth for bookshelf).
            // MongoDB tbrBooks may be empty or stale if the user manages books via Go.
            // We fetch Go TBR and: (1) add missing books, (2) overlay current_page.
            fetch(`/api/users/${encodeURIComponent(activeUsername)}/books?type=tbr&limit=200`)
              .then((r) => (r.ok ? r.json() : null))
              .then((goData: { books?: Record<string, unknown>[] } | null) => {
                if (!goData?.books?.length) return;

                type GoEntry = Record<string, unknown>;
                const goBooks = goData.books as GoEntry[];

                // Transform each TBR entry. The route returns flat fields
                // (title, cover, authors, current_page, totalPages) directly on entry.
                const goTbrBooks = goBooks.map((entry, idx) => {
                  // Support both flat (from route) and nested (raw Go pass-through) shapes.
                  const b = (entry.book || {}) as GoEntry;
                  const vi = (b.volumeInfo || {}) as GoEntry;
                  const imageLinks = (vi.imageLinks || {}) as GoEntry;
                  const nestedAuthors = vi.authors as string[] | undefined;
                  const flatAuthors = entry.authors as string[] | undefined;
                  const authors = nestedAuthors || flatAuthors || [];
                  const cp = (entry.current_page ?? entry.pagesRead) as number | undefined;
                  const addedAt = entry.created_at as string | undefined;
                  const flatTitle = (entry.title as string) || undefined;
                  const flatCover = (entry.cover as string) || undefined;
                  const flatTotalPages = (entry.totalPages as number) || undefined;
                  return {
                    id: String(entry.book_id || entry.bookId || b.id || `go-tbr-${idx}`),
                    bookId: String(entry.book_id || entry.bookId || b.id || ""),
                    isbndbId: b.isbndbId as string | undefined,
                    openLibraryId: b.openLibraryId as string | undefined,
                    title: (vi.title as string) || flatTitle || "Unknown Title",
                    author: authors[0] || "Unknown Author",
                    cover:
                      (imageLinks.thumbnail as string) ||
                      (imageLinks.medium as string) ||
                      flatCover ||
                      DEFAULT_COVER,
                    addedOn: addedAt
                      ? `Added ${new Date(addedAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}`
                      : "Added",
                    urgency: (entry.tbr_priority as "Soon" | "Eventually" | "This weekend") || undefined,
                    whyNow: entry.tbr_notes as string | undefined,
                    pagesRead: typeof cp === "number" && cp > 0 ? cp : 0,
                    addedAt: isoOrUndefined(addedAt),
                    totalPages: typeof vi.pageCount === "number" ? vi.pageCount : (flatTotalPages ?? 0),
                  };
                });

                setTbrBooks((prev) => {
                  // Build set of all identifiers already in the list.
                  const existingIds = new Set<string>();
                  for (const book of prev) {
                    const bw = book as TbrBook & { bookId?: string; isbndbId?: string; openLibraryId?: string };
                    for (const k of [bw.id, bw.bookId, bw.isbndbId, bw.openLibraryId].filter(Boolean)) {
                      existingIds.add(String(k));
                    }
                  }

                  // Build cpMap: identifier → { pagesRead, totalPages }.
                  const cpMap = new Map<string, { pagesRead: number; totalPages: number }>();
                  for (const goBook of goTbrBooks) {
                    if (goBook.pagesRead > 0) {
                      const val = { pagesRead: goBook.pagesRead, totalPages: goBook.totalPages };
                      for (const k of [goBook.id, goBook.bookId, goBook.isbndbId, goBook.openLibraryId].filter(Boolean)) {
                        cpMap.set(String(k), val);
                      }
                    }
                  }

                  // Update pagesRead + totalPages on existing books.
                  const updated = prev.map((book) => {
                    const bw = book as TbrBook & { bookId?: string; isbndbId?: string; openLibraryId?: string };
                    const keys = [bw.id, bw.bookId, bw.isbndbId, bw.openLibraryId].filter(Boolean) as string[];
                    for (const k of keys) {
                      const val = cpMap.get(k);
                      if (val) return { ...book, pagesRead: val.pagesRead, totalPages: val.totalPages };
                    }
                    return book;
                  });

                  // Append Go books not yet in the list (e.g. added via Go, not MongoDB).
                  const toAdd = goTbrBooks.filter((goBook) => {
                    const keys = [goBook.id, goBook.bookId, goBook.isbndbId, goBook.openLibraryId].filter(Boolean) as string[];
                    return !keys.some((k) => existingIds.has(k));
                  });

                  return [...updated, ...toAdd];
                });
              })
              .catch(() => {/* non-critical */});

            setReadingLists(Array.isArray(data.user.readingLists) ? data.user.readingLists.map(toReadingList) : []);

            // Thoughts arrive already shaped by lib/thoughts (toThought).
            const transformedDiaryEntries: DiaryEntry[] = Array.isArray(data.user.diaryEntries) ? data.user.diaryEntries : [];
            setDiaryEntries(transformedDiaryEntries);

            // Set follower/following counts
            setFollowersCount(data.user.followersCount || 0);
            setFollowingCount(data.user.followingCount || 0);

            // Persist full user data to localStorage for stale-while-revalidate
            const isFromCache = !!(data as { _fromCache?: boolean })?._fromCache;
            if (typeof window !== "undefined") {
              if (isFromCache) {
                // Showing stale data — notify user
                toast.info("Showing saved data", { description: "Rate limited. Refresh for latest." });
              } else {
                try {
                  localStorage.setItem(
                    `pb_profile_full_${activeUsername}`,
                    JSON.stringify({ user: data.user, ts: Date.now() })
                  );
                } catch { /* storage quota exceeded */ }
              }
            }
          } else if (!(data as { _fromCache?: boolean })?._fromCache) {
            // User not found (only clear state on true 404, not rate limits)
            console.warn("User profile not found in database");
            setProfileData(null);
            setFavoriteBooks([]);
            setBookshelfBooks([]);
            setLikedBooks([]);
            setTbrBooks([]);
            setReadingLists([]);
            setDiaryEntries([]);
          }
        })
        .catch((err) => {
          console.error("Failed to load user profile:", err);
          // Reset ref so it can retry
          loadedUsernameRef.current = null;
        })
        .finally(() => {
          setIsLoadingProfile(false);
        });
    }
  }, [activeUsername, isAuthenticated, authLoading, user?.username, user?.id]);

  // Extract username to a stable variable
  const currentUsername = user?.username ?? null;
  const isOwnProfile = React.useMemo(() => {
    return isAuthenticated && currentUsername === activeUsername;
  }, [isAuthenticated, currentUsername, activeUsername]);

  // The owner always sees their own profile; everyone else is bound by canView.
  const isLocked = !canView && !isOwnProfile;

  const handleAuthPrompt = React.useCallback(() => {
    setAuthPromptOpen(true);
  }, []);

  // Check if current user is following this profile
  React.useEffect(() => {
    if (!isAuthenticated || !currentUsername || isOwnProfile || !activeUsername) {
      setIsFollowing(false);
      return;
    }

    // Go API returns { users, total_count }; profile GET does not include a `following` id list.
    const checkFollowStatus = async () => {
      try {
        const targetLower = activeUsername.toLowerCase();
        let page = 1;
        const pageSize = 100;
        const maxPages = 20;

        while (page <= maxPages) {
          const response = await fetch(
            `/api/users/${encodeURIComponent(currentUsername)}/following?page=${page}&pageSize=${pageSize}`
          );
          if (!response.ok) {
            setIsFollowing(false);
            return;
          }
          const data = await response.json();
          const users: Array<{ username?: string }> = Array.isArray(data.users)
            ? data.users
            : Array.isArray(data.following)
              ? data.following
              : [];
          const match = users.some(
            (u) => typeof u.username === "string" && u.username.toLowerCase() === targetLower
          );
          if (match) {
            setIsFollowing(true);
            return;
          }
          const total = typeof data.total_count === "number" ? data.total_count : 0;
          if (page * pageSize >= total) break;
          page += 1;
        }
        setIsFollowing(false);
      } catch (error) {
        console.error("Failed to check follow status:", error);
        setIsFollowing(false);
      }
    };

    // Properly handle the async function to prevent unhandled rejections
    checkFollowStatus().catch((error) => {
      console.error("Unhandled error in checkFollowStatus:", error);
      setIsFollowing(false);
    });
  }, [isAuthenticated, currentUsername, activeUsername, isOwnProfile]);

  // Fetch leaderboard stats for any profile being viewed
  React.useEffect(() => {
    if (!activeUsername) return;
    const url = isOwnProfile ? '/api/leaderboard/me' : `/api/users/${encodeURIComponent(activeUsername)}/stats`;
    fetch(url)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setLeaderboardStats(data); })
      .catch(() => {});
  }, [isOwnProfile, activeUsername]);

  // Fetch cookie-based streak (accurate, server-tracked) — own profile only
  React.useEffect(() => {
    if (!isOwnProfile || !activeUsername) return;
    fetch(`/api/users/${encodeURIComponent(activeUsername)}/streak`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data && typeof data.streak === 'number') setCookieStreak(data.streak); })
      .catch(() => {});
  }, [isOwnProfile, activeUsername]);

  // Handle follow/unfollow action (POST follow / DELETE unfollow — must match API routes)
  const handleFollow = React.useCallback(async () => {
    if (!isAuthenticated) {
      setAuthPromptOpen(true);
      return;
    }

    setIsFollowLoading(true);
    try {
      const response = await fetch(
        `/api/users/${encodeURIComponent(activeUsername)}/follow`,
        { method: isFollowing ? "DELETE" : "POST" }
      );

      if (!response.ok) {
        let message = `Could not ${isFollowing ? "unfollow" : "follow"} (${response.status})`;
        try {
          const err = await response.json();
          const e = err as { error?: string | { message?: string }; details?: string; message?: string };
          if (typeof e?.error === "string") message = e.error;
          else if (e?.error && typeof e.error === "object" && typeof e.error.message === "string") {
            message = e.error.message;
          } else if (typeof e?.message === "string") message = e.message;
          else if (typeof e?.details === "string") message = e.details;
        } catch {
          /* keep message */
        }
        throw new Error(message);
      }

      const data = await response.json();

      setIsFollowing(data.isFollowing);
      setHasRequested(data.hasRequested === true);
      setFollowersCount(data.followersCount);

      if (isOwnProfile) {
        setFollowingCount(data.followingCount);
      }
    } catch (error) {
      console.error("Follow/unfollow error:", error);
      toast.error(error instanceof Error ? error.message : "Follow action failed");
    } finally {
      setIsFollowLoading(false);
    }
  }, [isAuthenticated, activeUsername, isOwnProfile, isFollowing]);

  const handleProfileSave = React.useCallback(async (data: EditableProfile) => {
    if (!activeUsername) return;

    try {
      setIsSavingProfile(true);
      setProfileSaveError(null);

      type ProfileUpdatePayload = {
        username?: string;
        name: string;
        bio: string;
        birthday: string | null;
        gender: string;
        pronouns: string[];
        links: string[];
        avatar: string;
      };
      const payload: ProfileUpdatePayload = {
        ...(data.username !== activeUsername ? { username: data.username } : {}),
        name: data.name,
        bio: data.bio,
        birthday: data.birthday || null,
        gender: data.gender,
        pronouns: Array.isArray(data.pronouns)
          ? data.pronouns.filter((p) => p && typeof p === "string" && p.trim().length > 0)
          : [],
        links: data.links
          ? data.links
            .split(",")
            .map((link) => link.trim())
            .filter(Boolean)
          : [],
        avatar: data.avatar || "",
      };

      const response = await fetch(`/api/users/${activeUsername}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 401) {
          window.location.href = "/login";
          return;
        }
        throw new Error(result.error || "Failed to update profile");
      }

      if (result.user) {
        setProfileData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            username: result.user.username ?? prev.username,
            name: result.user.name ?? prev.name,
            bio: result.user.bio ?? prev.bio,
            avatar: result.user.avatar ?? prev.avatar,
            birthday: result.user.birthday ?? prev.birthday,
            gender: result.user.gender ?? prev.gender,
            pronouns: Array.isArray(result.user.pronouns) ? result.user.pronouns : prev.pronouns,
            links: Array.isArray(result.user.links)
              ? result.user.links.join(", ")
              : result.user.links ?? prev.links,
            isPublic:
              typeof result.user.isPublic === "boolean" ? result.user.isPublic : prev.isPublic,
            email: result.user.email ?? prev.email ?? "",
          };
        });

        // Dispatch custom event to notify other components (like mobile dock) that avatar was updated
        if (typeof window !== "undefined" && result.user.avatar) {
          window.dispatchEvent(new CustomEvent("profileAvatarUpdated", {
            detail: { avatar: result.user.avatar, username: result.user.username || activeUsername }
          }));
        }

        if (result.user.username && result.user.username !== activeUsername) {
          setActiveUsername(result.user.username);
          // Redirect to new username URL
          window.location.href = `/u/${result.user.username}`;
        }

        // Update cache after successful save
        const cacheKey = `profile_${result.user.username || activeUsername}`;
        if (typeof window !== "undefined") {
          try {
            // Use the updated profile data from result
            const updatedProfile = {
              username: result.user.username ?? data.username,
              name: result.user.name ?? data.name,
              birthday: result.user.birthday ?? data.birthday,
              email: result.user.email ?? data.email,
              bio: result.user.bio ?? data.bio,
              pronouns: Array.isArray(result.user.pronouns) ? result.user.pronouns : data.pronouns,
              links: Array.isArray(result.user.links) ? result.user.links.join(", ") : (result.user.links ?? data.links),
              gender: result.user.gender ?? data.gender,
              isPublic: typeof result.user.isPublic === "boolean" ? result.user.isPublic : data.isPublic,
              avatar: result.user.avatar ?? data.avatar,
            };
            sessionStorage.setItem(cacheKey, JSON.stringify({
              data: updatedProfile,
              timestamp: Date.now(),
            }));
          } catch {
            // Storage quota exceeded or not available
          }
        }

        // Update original profile ref with saved data
        if (result.user) {
          const updatedProfile = {
            username: result.user.username ?? data.username,
            name: result.user.name ?? data.name,
            birthday: result.user.birthday ?? data.birthday,
            email: result.user.email ?? data.email,
            bio: result.user.bio ?? data.bio,
            pronouns: Array.isArray(result.user.pronouns) ? result.user.pronouns : data.pronouns,
            links: Array.isArray(result.user.links)
              ? result.user.links.join(", ")
              : result.user.links ?? data.links,
            gender: result.user.gender ?? data.gender,
            isPublic: typeof result.user.isPublic === "boolean" ? result.user.isPublic : data.isPublic,
            avatar: result.user.avatar ?? data.avatar,
          };
          originalProfileDataRef.current = JSON.parse(JSON.stringify(updatedProfile));
        }

        setIsEditOpen(false);
      }
    } catch (error) {
      console.error("Failed to save profile:", error);
      setProfileSaveError(error instanceof Error ? error.message : "Failed to save profile");
    } finally {
      setIsSavingProfile(false);
    }
  }, [activeUsername]);

  // Set data attribute for MobileDock to check when edit form opens/closes
  React.useEffect(() => {
    if (typeof document !== 'undefined') {
      if (isEditOpen && isMobile) {
        document.body.setAttribute('data-edit-open', 'true');
      } else {
        document.body.removeAttribute('data-edit-open');
      }
    }
  }, [isEditOpen, isMobile]);

  // Store original profile data when edit form opens to restore on cancel
  const prevIsEditOpenRef = React.useRef(false);
  React.useEffect(() => {
    // Only store original data when form transitions from closed to open
    if (isEditOpen && !prevIsEditOpenRef.current && profileData) {
      // Deep clone the profile data to store as original
      originalProfileDataRef.current = JSON.parse(JSON.stringify(profileData));
    }
    prevIsEditOpenRef.current = isEditOpen;
  }, [isEditOpen, profileData]);

  // Derived XP data for the ring / level card.
  // Prefer leaderboard stats (richer), fall back to fields baked into profileData.
  const pdAny = profileData as { totalXp?: number; level?: number; levelName?: string; currentStreak?: number } | null;
  const totalXp   = leaderboardStats?.total_xp    ?? pdAny?.totalXp   ?? 0;
  const level     = leaderboardStats?.level        ?? pdAny?.level     ?? 1;
  const levelName = leaderboardStats?.level_name   ?? pdAny?.levelName ?? getLevelName(level);
  // Prefer cookie-based streak (accurate server-tracked) over Go backend streak (may lag)
  const currentStreak = cookieStreak ?? leaderboardStats?.current_streak ?? pdAny?.currentStreak ?? 0;
  // booksReadTotal is Go's count of the whole shelf; bookshelfBooks is only the
  // first 100 rows the profile route loads, so it is a floor, never the stat.
  const booksReadStat = booksReadTotal || leaderboardStats?.books_read || bookshelfBooks.length || 0;
  // XP-within-level using backend's variable thresholds
  const levelStart   = xpAtLevelStart(level);
  const levelEnd     = xpAtLevelStart(level + 1);
  const xpInLevel    = totalXp - levelStart;
  const xpForLevel   = levelEnd - levelStart;
  const xpPct        = (xpInLevel / xpForLevel) * 100;
  const xpToNext     = levelEnd - totalXp;
  const _nextTierName = getLevelName(level + 1);
  const nextLevelName = _nextTierName !== levelName ? _nextTierName : `Level ${level + 1}`;

  const header = isMobile ? <Header minimalMobile /> : <HomeLayoutHeader />;

  if (isLoadingProfile || !profileData) {
    return (
      <main className="min-h-screen overflow-x-clip bg-background [overflow-anchor:none]">
        {header}
        <div className="pt-16">
          {isLoadingProfile ? (
            <ProfileSkeleton />
          ) : (
            <div className="cw-wrap py-24">
              <EmptyState title="This profile couldn’t be found" description="Check the username, or try again in a moment." actionLabel="Go home" actionHref="/" />
            </div>
          )}
        </div>
      </main>
    );
  }

  // Helper to reload favorites
  const reloadFavorites = async () => {
    if (!activeUsername) return;
    try {
      const response = await fetch(
        `/api/users/${encodeURIComponent(activeUsername)}/books?type=favorite&t=${Date.now()}`,
        { cache: "no-store" }
      );
      if (response.ok) {
        const data = await response.json();
        type FavFromAPI = {
          book?: {
            id?: string;
            slug?: string;
            isbndbId?: string;
            openLibraryId?: string;
            volumeInfo?: {
              title?: string;
              authors?: string[];
              imageLinks?: { thumbnail?: string; medium?: string; small?: string };
            };
          };
        };
        // DEFAULT_COVER imported from @/lib/utils
        const transformedFavoriteBooks: ProfileBook[] = Array.isArray(data.books)
          ? data.books.map((fav: FavFromAPI, idx: number) => {
              const book = fav.book ?? {};
              const vi = book.volumeInfo ?? {};
              const cover =
                vi.imageLinks?.thumbnail ||
                vi.imageLinks?.medium ||
                vi.imageLinks?.small ||
                DEFAULT_COVER;
              return {
                id: book.id || `fav-${idx}`,
                title: vi.title || "Unknown Title",
                author: vi.authors?.[0] || "Unknown Author",
                cover,
                slug: book.slug,
                bookId: book.id,
                isbndbId: book.isbndbId,
                openLibraryId: book.openLibraryId,
              };
            })
          : [];
        setFavoriteBooks(transformedFavoriteBooks);
        sessionStorage.removeItem(`profile_${activeUsername}`);
      }
    } catch (error) {
      console.error("Failed to reload favorite books:", error);
    }
  };

  const refreshLists = async () => {
    try {
      const response = await fetch(`/api/users/${encodeURIComponent(activeUsername)}/lists`);
      if (!response.ok) return;
      const data = await response.json();
      setReadingLists(Array.isArray(data.lists) ? data.lists.map(toReadingList) : []);
    } catch (error) {
      console.error("Failed to refresh lists:", error);
    }
  };

  // Reading now = TBR books with logged pages (the Go overlay adds totalPages).
  const currentlyReading = tbrBooks.filter((b) => (b.pagesRead ?? 0) > 0);

  const displayName = profileData.name || profileData.username;
  const hasAvatar = !!profileData.avatar && profileData.avatar !== DEFAULT_AVATAR;
  const showTopFour = !isLocked && (isOwnProfile || favoriteBooks.length > 0);
  const tabs: { key: Tab; count?: number }[] = [
    { key: "Finished", count: booksReadStat },
    { key: "Wall", count: tbrBooks.length },
    { key: "Liked", count: likedBooks.length },
    { key: "Lists", count: readingLists.length },
    { key: "Thoughts", count: diaryEntries.length },
    ...(isOwnProfile ? [{ key: "Taste" as const }] : []),
  ];
  // Taste is the owner's alone; anyone else arriving on ?tab=Taste gets Finished.
  const tab: Tab = activeTab === "Taste" && !isOwnProfile ? "Finished" : activeTab;
  const shareText = `Check out ${displayName} on Paperboxd`;

  return (
    <main className="min-h-screen overflow-x-clip bg-background [overflow-anchor:none]">
      {(!isMobile || !isEditOpen) && header}

      <div className="pt-16">
        <div className="cw-wrap pb-32 md:pb-24">
          {/* ── Header: who, stats, chips │ Top 4 ── */}
          <section className={cn("cw-phead", !showTopFour && "cw-phead-solo")}>
            <div className="flex min-w-0 flex-col gap-[18px]">
              <span className="cw-av cw-av-lg" style={hasAvatar ? undefined : { background: avatarBg(displayName) }}>
                {hasAvatar ? (
                  <Image src={profileData.avatar} alt="" width={96} height={96} unoptimized />
                ) : (
                  displayName.charAt(0).toUpperCase()
                )}
              </span>
              <div className="flex flex-col gap-1">
                <h1 className="cw-h1 break-words">{displayName}</h1>
                <span className="cw-lead !text-muted-foreground">
                  @{profileData.username}
                  {profileData.pronouns?.length ? ` · ${profileData.pronouns.join("/")}` : ""}
                </span>
              </div>
              {profileData.bio && <p className="cw-lead max-w-[560px]">{profileData.bio}</p>}
              {/* The stats line carries the total, so the identity line is left
                  with genres, this year's count, or the join date. */}
              <ReadingIdentity books={bookshelfBooks} booksReadTotal={0} createdAt={joinedAt} className="text-[14.5px]" />
              <div className="cw-stats">
                <span>
                  <b>{booksReadStat.toLocaleString()}</b> {booksReadStat === 1 ? "book" : "books"}
                </span>
                {pagesReadTotal > 0 && (
                  <span>
                    <b>{pagesReadTotal.toLocaleString()}</b> pages
                  </span>
                )}
                <FollowersFollowingDialog type="followers" username={profileData.username} count={followersCount} isAuthenticated={isAuthenticated} />
                <FollowersFollowingDialog type="following" username={profileData.username} count={followingCount} isAuthenticated={isAuthenticated} />
                {isOwnProfile && leaderboardStats?.xp_rank ? (
                  <span>
                    <b>#{leaderboardStats.xp_rank}</b> on the leaderboard
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {currentStreak > 0 && (
                  <span className="cw-streak">
                    <svg viewBox="0 0 24 24" className="size-[18px]" fill="currentColor" aria-hidden>
                      <path d="M12 3c.6 3.2 4.8 5 4.8 9.8a4.8 4.8 0 1 1-9.6 0c0-2 .9-3.4 2-4.5.1 1.9.9 3 2 3.3C10.6 8.8 11 6 12 3Z" />
                    </svg>
                    {currentStreak}-day streak
                  </span>
                )}
                {totalXp > 0 && (
                  <LevelChip
                    level={level}
                    levelName={levelName}
                    totalXp={totalXp}
                    xpPct={xpPct}
                    xpToNext={xpToNext}
                    nextLevelName={nextLevelName}
                  />
                )}
                {isOwnProfile ? (
                  <button
                    type="button"
                    className="cw-btn cw-btn-line"
                    onClick={() => {
                      setProfileSaveError(null);
                      setIsEditOpen(true);
                    }}
                  >
                    Edit profile
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleFollow}
                    disabled={isFollowLoading}
                    className={cn("cw-btn disabled:opacity-60", isFollowing || hasRequested ? "cw-btn-line" : "cw-btn-ink")}
                  >
                    {isFollowLoading && <Spinner />}
                    {isFollowing ? "Following" : hasRequested ? "Requested" : "Follow"}
                  </button>
                )}
                {!isOwnProfile && isAuthenticated && (
                  <button
                    type="button"
                    className="cw-btn cw-btn-line"
                    onClick={() => router.push(`/inbox?to=${encodeURIComponent(activeUsername)}`)}
                  >
                    Message
                  </button>
                )}
                <Dropdown.Root>
                  <Dropdown.Trigger aria-label="Share profile" className="cw-btn cw-btn-line cw-btn-icon">
                    <Share className="size-[18px]" />
                  </Dropdown.Trigger>
                  <Dropdown.Popover align="end">
                    <Dropdown.Menu>
                      <Dropdown.Item
                        icon={Link2}
                        label="Copy link"
                        onClick={() => {
                          navigator.clipboard.writeText(window.location.href).then(
                            () => toast.success("Profile link copied"),
                            () => toast.error("Couldn’t copy the link"),
                          );
                        }}
                      />
                      <Dropdown.Item
                        icon={() => (
                          <svg viewBox="0 0 24 24" className="size-4 fill-current text-muted-foreground" aria-hidden="true">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.737-8.835L1.254 2.25H8.08l4.253 5.622 5.911-5.622Zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                          </svg>
                        )}
                        label="Share on X"
                        onClick={() => {
                          const url = window.location.href;
                          window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(shareText)}`, "_blank", "noopener,noreferrer");
                        }}
                      />
                      <Dropdown.Item
                        icon={() => (
                          <svg viewBox="0 0 24 24" className="size-4 fill-current text-muted-foreground" aria-hidden="true">
                            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                          </svg>
                        )}
                        label="Share on WhatsApp"
                        onClick={() => {
                          window.open(`https://wa.me/?text=${encodeURIComponent(shareText + " " + window.location.href)}`, "_blank", "noopener,noreferrer");
                        }}
                      />
                      {typeof navigator !== "undefined" && "share" in navigator && (
                        <>
                          <Dropdown.Separator />
                          <Dropdown.Item
                            icon={Share2}
                            label="More options"
                            onClick={() => {
                              navigator
                                .share({ title: `${displayName} on Paperboxd`, url: window.location.href })
                                .catch(() => {/* user dismissed */});
                            }}
                          />
                        </>
                      )}
                    </Dropdown.Menu>
                  </Dropdown.Popover>
                </Dropdown.Root>
              </div>
            </div>

            {showTopFour && (
              <TopFour books={favoriteBooks} username={activeUsername} canEdit={isOwnProfile} onUpdate={reloadFavorites} />
            )}
          </section>

          <FollowRequestsPanel enabled={isOwnProfile && !profileData.isPublic} />

          {/* Bound to the page-level authPromptOpen that handleFollow and
              handleAuthPrompt set, so signed-out Follow and the tab banner
              both open the sign-up gate. */}
          <SignupGate open={authPromptOpen} onOpenChange={setAuthPromptOpen} />

          {isLocked ? (
            <div className="mx-auto max-w-md py-20 text-center">
              <div className="mx-auto mb-5 grid size-12 place-items-center rounded-full bg-secondary">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <rect x="4" y="10.5" width="16" height="10" rx="2" />
                  <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" />
                </svg>
              </div>
              <h2 className="cw-h3">This account is private</h2>
              <p className="mt-2 text-[14px] text-muted-foreground">
                {hasRequested
                  ? `${displayName} has to approve your request before you can see their shelves, thoughts and lists.`
                  : `Follow ${displayName} to see their shelves, thoughts and lists.`}
              </p>
            </div>
          ) : (
            <>
              {/* ── Reading now ── */}
              {currentlyReading.length > 0 && (
                <section className="cw-now2" aria-label="Reading now">
                  {currentlyReading.slice(0, 2).map((book) => {
                    const pagesRead = book.pagesRead ?? 0;
                    const total = book.totalPages ?? 0;
                    const pct = total > 0 ? Math.min(100, Math.round((pagesRead / total) * 100)) : 0;
                    return (
                      <Link key={book.id} href={`/b/${book.id}`} className="cw-nowc">
                        <Cover src={book.cover} title={book.title} author={book.author} className="w-12 shrink-0" sizes="48px" />
                        <div className="flex min-w-0 flex-1 flex-col gap-2">
                          <div className="flex items-baseline justify-between gap-3">
                            <b className="truncate text-[13.5px] font-semibold">{book.title}</b>
                            <span className="cw-label shrink-0">Reading now</span>
                          </div>
                          {total > 0 && (
                            <div className="cw-bar">
                              <i style={{ width: `${pct}%` }} />
                            </div>
                          )}
                          <span className="cw-num text-[12px] text-muted-foreground">
                            p. {pagesRead.toLocaleString()}
                            {total > 0 ? ` of ${total.toLocaleString()}` : ""}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </section>
              )}

              {/* ── Tabs ── */}
              <div className={cn("cw-tabs", currentlyReading.length > 0 && "mt-10")} role="tablist" aria-label="Profile">
                {tabs.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    id={`profile-tab-${t.key}`}
                    aria-selected={tab === t.key}
                    aria-controls="profile-panel"
                    onClick={() => setActiveTab(t.key)}
                  >
                    {t.key}
                    {t.count ? <span className="cw-tab-ct">{t.count.toLocaleString()}</span> : null}
                  </button>
                ))}
              </div>

              <div id="profile-panel" role="tabpanel" aria-labelledby={`profile-tab-${tab}`} key={tab}>
                {!isAuthenticated ? (
                  <AuthRequiredBanner onSignIn={handleAuthPrompt} />
                ) : tab === "Finished" ? (
                  <FinishedSection books={bookshelfBooks} total={booksReadStat} isOwnProfile={isOwnProfile} />
                ) : tab === "Wall" ? (
                  <WallSection books={tbrBooks} username={activeUsername} isOwnProfile={isOwnProfile} />
                ) : tab === "Liked" ? (
                  <LikedSection books={likedBooks} isOwnProfile={isOwnProfile} />
                ) : tab === "Lists" ? (
                  <ListsSection lists={readingLists} canEdit={isOwnProfile} username={activeUsername} onChanged={refreshLists} />
                ) : tab === "Thoughts" ? (
                  <DiarySection
                    entries={diaryEntries}
                    isOwnProfile={isOwnProfile}
                    username={activeUsername}
                    onRefresh={async () => {
                      if (activeUsername) await fetchDiaryEntries(activeUsername);
                    }}
                  />
                ) : (
                  <TasteDashboard />
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Edit Profile Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-xl p-0 gap-0 flex flex-col max-h-[80vh] overflow-hidden">
          <DialogHeader className="shrink-0 px-6 py-4 border-b border-border">
            <DialogTitle className="text-base font-semibold">Edit profile</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto flex-1 scrollbar-hide">
            <EditProfileForm
              key={isEditOpen ? "open" : "closed"}
              profile={profileData || defaultProfile}
              onSubmitProfile={handleProfileSave}
              onCancel={() => setIsEditOpen(false)}
              isSubmitting={isSavingProfile}
              submitError={profileSaveError}
            />
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
