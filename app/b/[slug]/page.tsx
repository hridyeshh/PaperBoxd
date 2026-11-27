"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Heart, Link2, ListPlus, Search, Send, Share, Star } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { toast } from "sonner";
import { format } from "date-fns";
import { NotFoundPage } from "@/components/ui/pages/not-found-page";
import { Button } from "@/components/ui/primitives/button";
import { Header } from "@/components/ui/layout/header-with-search";
import { HomeLayoutHeader } from "@/components/ui/layout/home-layout-header";
import { useIsMobile } from "@/hooks/use-media-query";
import { stripHtmlTags, cn, DEFAULT_AVATAR } from "@/lib/utils";
import { SignupGate, type GateAction } from "@/components/ui/dialogs/signup-gate";
import { BookCarousel, BookCarouselBook } from "@/components/ui/home/book-carousel";
import { DiaryEditorDialog } from "@/components/ui/dialogs/diary-editor-dialog";
import { FinishDialog } from "@/components/ui/book/finish-dialog";
import { AddToListDialog } from "@/components/ui/dialogs/add-to-list-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/primitives/dialog";
import { Input } from "@/components/ui/primitives/input";
import { StarRating, MIN_PAGES_TO_RATE } from "@/components/ui/star-rating";
import { ReviewsList } from "@/components/ui/reviews-list";
import { useBookSocial, useBookFit } from "@/hooks/use-book-social";
import { track } from "@/lib/analytics";
import { celebrateStreakIfFirstLog } from "@/components/ui/features/streak-takeover";
import { HeroRating, ProofStrip, BookLists, RatingBars, oneDecimal, avatarBg } from "@/components/ui/book/social-proof";
import { ReadNowSection, type ReadLinks } from "@/components/ui/book/read-now-section";
import { ProgressRow } from "@/components/ui/book/progress-row";
import { BookPageSkeleton } from "@/components/ui/book/book-skeleton";
import { useCoverTint } from "@/components/ui/book/use-cover-tint";
import { Cover } from "@/components/ui/shared/cover";

interface IndustryIdentifier {
  type?: string;
  identifier?: string;
}

interface BookDetails {
  id: string;
  volumeInfo: {
    title: string;
    subtitle?: string;
    authors?: string[];
    publisher?: string;
    publishedDate?: string;
    description?: string;
    pageCount?: number;
    categories?: string[];
    averageRating?: number;
    ratingsCount?: number;
    language?: string;
    industryIdentifiers?: IndustryIdentifier[];
    imageLinks?: {
      smallThumbnail?: string;
      thumbnail?: string;
      small?: string;
      medium?: string;
      large?: string;
      extraLarge?: string;
    };
    previewLink?: string;
    infoLink?: string;
    canonicalVolumeLink?: string;
  };
  saleInfo?: {
    country?: string;
    saleability?: string;
    isEbook?: boolean;
    buyLink?: string;
    listPrice?: {
      amount: number;
      currencyCode: string;
    };
    retailPrice?: {
      amount: number;
      currencyCode: string;
    };
  };
  paperboxdStats?: {
    rating?: number;
    ratingsCount?: number;
    totalReads?: number;
    totalLikes?: number;
    totalTBR?: number;
  };
  _id?: string;
  bookId?: string;
  /** Single-book detail only; absent on search/list items. */
  read_links?: ReadLinks | null;
}

type AuthorBio = {
  found: boolean;
  name: string;
  description?: string;
  extract: string;
  photo_url: string;
  wikipedia_url: string;
};

/** The server keeps one bookshelf status per book; the shelf control mirrors it. */
type Shelf = "to-read" | "reading" | "read" | null;

/** Shelf → the books route's POST type, which maps to that Go status. */
const SHELF_TYPE = { "to-read": "tbr", reading: "currently_reading", read: "bookshelf" } as const;

/** 10- or 13-digit ISBN for Postgres resolve (ISBNdb / Go expect digits only). */
function extractIsbnDigitsForResolve(book: BookDetails): string | undefined {
  const ids = book.volumeInfo?.industryIdentifiers;
  if (Array.isArray(ids)) {
    for (const pref of ["ISBN_13", "ISBN_10", "ISBN"]) {
      const hit = ids.find((x) => x.type === pref && x.identifier?.trim());
      if (hit?.identifier) {
        const d = hit.identifier.replace(/\D/g, "");
        if (d.length === 13 || d.length === 10) return d;
      }
    }
    for (const x of ids) {
      if (!x.identifier) continue;
      const d = x.identifier.replace(/\D/g, "");
      if (d.length === 13 || d.length === 10) return d;
    }
  }
  if (book.id) {
    const d = book.id.replace(/\D/g, "");
    if (d.length === 13 || d.length === 10) return d;
  }
  return undefined;
}

/** Google Books volume id when `id` is not UUID / Mongo / ISBN / Open Library key. */
function extractGoogleVolumeIdForResolve(book: BookDetails): string | undefined {
  const id = book.id?.trim();
  if (!id) return undefined;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return undefined;
  }
  if (/^[0-9a-f]{24}$/i.test(id)) return undefined;
  if (id.startsWith("OL") || id.startsWith("/works/")) return undefined;
  const digitsOnly = id.replace(/\D/g, "");
  if (digitsOnly.length === 10 || digitsOnly.length === 13) return undefined;
  if (/^[A-Za-z0-9_-]+$/.test(id) && id.length >= 6) return id;
  return undefined;
}

/** Largest cover the record carries, or "" for the typeset fallback. */
function coverOf(book: BookDetails): string {
  const l = book.volumeInfo.imageLinks;
  return l?.extraLarge || l?.large || l?.medium || l?.thumbnail || l?.smallThumbnail || "";
}

/** "en" → "English"; falls back to the code when the runtime doesn't know it. */
function languageName(code?: string): string | null {
  if (!code) return null;
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

// A "canonical" ID is a 24-char hex MongoDB ObjectId or a UUID (with hyphens).
// Anything else (text slug, title-based slug, etc.) should be normalised away.
const MONGO_ID_RE = /^[0-9a-f]{24}$/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function isCanonicalId(s: string) {
  return MONGO_ID_RE.test(s) || UUID_RE.test(s);
}

export default function BookDetailPage() {
  const params = useParams();
  const slug = params?.slug as string;
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const isMobile = useIsMobile();

  const [book, setBook] = React.useState<BookDetails | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Track if book is in user's collections
  const [isLiked, setIsLiked] = React.useState(false);
  const [shelf, setShelf] = React.useState<Shelf>(null);
  const isInBookshelf = shelf === "read";

  // Reading progress
  const [pagesRead, setPagesRead] = React.useState(0);
  const [startedAt, setStartedAt] = React.useState<string | null>(null);
  // What the shelf control shows: the server files a part-read book as to-read,
  // so logged pages read as Reading.
  const shownShelf: Shelf = shelf === "read" ? "read" : shelf === "reading" || pagesRead > 0 ? "reading" : shelf;
  const [isUpdatingProgress, setIsUpdatingProgress] = React.useState(false);

  // Sign-up gate (signed out): which action opened it
  const [showSignupPrompt, setShowSignupPrompt] = React.useState(false);
  const [signupAction, setSignupAction] = React.useState<GateAction>("to-read");

  // Diary editor dialog state
  const [showDiaryEditor, setShowDiaryEditor] = React.useState(false);
  const [showFinish, setShowFinish] = React.useState(false);

  const [existingDiaryContent, setExistingDiaryContent] = React.useState<string>("");

  // Add to list dialog state
  const [showAddToList, setShowAddToList] = React.useState(false);

  // Share dialog state
  type UserForShare = {
    id: string;
    username: string;
    name?: string;
    avatar?: string;
  };
  const [isShareOpen, setIsShareOpen] = React.useState(false);
  const [following, setFollowing] = React.useState<UserForShare[]>([]);
  const [isLoadingFollowing, setIsLoadingFollowing] = React.useState(false);
  const [shareSearchQuery, setShareSearchQuery] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<UserForShare[]>([]);
  const [isSearchingUsers, setIsSearchingUsers] = React.useState(false);

  // Carousel data
  const [similarBooks, setSimilarBooks] = React.useState<BookCarouselBook[]>([]);
  const [authorBooks, setAuthorBooks] = React.useState<BookCarouselBook[]>([]);
  const [authorBios, setAuthorBios] = React.useState<Record<string, AuthorBio>>({});
  const [expandedBios, setExpandedBios] = React.useState<Set<string>>(new Set());

  // Description expanded state
  const [descExpanded, setDescExpanded] = React.useState(false);

  // Social proof: Paperboxd reader stats, people the viewer follows, and the
  // public lists this book appears in. One request, three surfaces.
  const socialBookId = book?._id || book?.bookId || book?.id || null;
  const { social, loaded: socialLoaded } = useBookSocial(socialBookId);
  const fit = useBookFit(socialBookId);

  // Header colour follows the cover; the reading row is focused from the shelf control.
  const tint = useCoverTint(book ? coverOf(book) : "", book?.volumeInfo.title ?? "");
  const progressRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!slug) return;

    const fetchBook = async () => {
      try {
        setLoading(true);
        setError(null);

        const endpoint = `/api/books/${encodeURIComponent(slug)}`;
        const response = await fetch(endpoint);

        if (!response.ok) {
          if (response.status === 404) {
            setError("Book not found");
          } else {
            const errorData = await response.json().catch(() => ({}));
            setError(errorData.error || "Failed to load book");
          }
          setLoading(false);
          return;
        }

        const data = await response.json();
        setBook(data);
      } catch (err) {
        console.error("Error fetching book:", err);
        setError("Failed to load book");
      } finally {
        setLoading(false);
      }
    };

    fetchBook();
  }, [slug]);

  // Canonical URL redirect — only normalise title-format slugs (contain "+").
  // ISBNs, Google Books IDs, and other plain ID slugs are kept as-is.
  React.useEffect(() => {
    if (!book) return;
    if (isCanonicalId(slug)) return;
    if (!slug.includes("+")) return; // already a clean ID — don't redirect
    const canonicalId = String(book._id || book.bookId || book.id || "").trim();
    if (canonicalId && isCanonicalId(canonicalId) && canonicalId !== slug) {
      router.replace(`/b/${canonicalId}`);
    }
  }, [book, slug, router]);

  // book_viewed is the second step of the discovery funnel: it is what turns a
  // recommendation impression into an "open". Deliberately not gated on
  // isAuthenticated — a logged-out visitor landing here from a shared link is
  // exactly the traffic the acquisition funnel needs to see, and the event
  // rides on anon_id in that case.
  const viewedBookId = book?.id || book?._id || book?.bookId;
  React.useEffect(() => {
    if (!viewedBookId) return;
    track("book_viewed", {}, String(viewedBookId));
  }, [viewedBookId]);

  // Check if book is in user's collections and if there's a diary entry
  React.useEffect(() => {
    if (!book || !isAuthenticated || !user?.username) {
      setIsLiked(false);
      setShelf(null);
      setExistingDiaryContent("");
      setPagesRead(0);
      return;
    }

    const checkBookStatus = async () => {
      try {
        const username = user?.username;
        const bookId = book.id || book._id || book.bookId;
        if (!bookId) return;
        const base = `/api/users/${encodeURIComponent(username)}`;
        const id = encodeURIComponent(String(bookId));

        // Per-book lookups: matching against the paged shelf lists missed older books.
        const [statusRes, progressRes] = await Promise.all([
          fetch(`${base}/books?type=status&bookId=${id}`),
          fetch(`${base}/reading-progress?bookId=${id}`),
        ]);

        if (statusRes.ok) {
          const s = (await statusRes.json()) as { isRead?: boolean; isLiked?: boolean; isTBR?: boolean; isOnShelf?: boolean };
          setIsLiked(!!s.isLiked);
          setShelf(s.isRead ? "read" : s.isTBR ? "to-read" : s.isOnShelf ? "reading" : null);
        }

        if (progressRes.ok) {
          const progressData = await progressRes.json();
          setPagesRead(typeof progressData.pagesRead === "number" ? progressData.pagesRead : 0);
          setStartedAt(typeof progressData.startedAt === "string" ? progressData.startedAt : null);
        }
      } catch (err) {
        console.error("Error checking book status:", err);
      }
    };

    checkBookStatus().catch((error) => {
      console.error("Unhandled error in checkBookStatus:", error);
    });
  }, [book, isAuthenticated, user?.username]);

  // Fetch following list when share modal opens
  React.useEffect(() => {
    if (isShareOpen && user?.username) {
      let isMounted = true;

      setIsLoadingFollowing(true);
      fetch(`/api/users/${encodeURIComponent(user?.username)}/following`)
        .then((res) => {
          if (!isMounted) return null;
          if (!res.ok) {
            throw new Error(`Failed to fetch following: ${res.status}`);
          }
          return res.json();
        })
        .then((data) => {
          if (!isMounted || !data) return;
          const raw = Array.isArray(data.users)
            ? data.users
            : Array.isArray(data.following)
              ? data.following
              : [];
          setFollowing(
            raw.map((u: { id?: string; username?: string; name?: string; avatar_url?: string; avatar?: string }) => ({
              id: u.id ?? "",
              username: u.username ?? "",
              name: u.name,
              avatar: u.avatar_url ?? u.avatar,
            }))
          );
        })
        .catch((err) => {
          if (!isMounted) return;
          console.error("Error fetching following:", err);
          setFollowing([]);
        })
        .finally(() => {
          if (isMounted) {
            setIsLoadingFollowing(false);
          }
        });

      return () => {
        isMounted = false;
      };
    } else if (!isShareOpen) {
      setFollowing([]);
      setShareSearchQuery("");
      setSearchResults([]);
    }
  }, [isShareOpen, user?.username]);

  // Search users as they type
  React.useEffect(() => {
    if (!shareSearchQuery.trim()) {
      setSearchResults([]);
      setIsSearchingUsers(false);
      return;
    }

    const timeoutId = setTimeout(async () => {
      setIsSearchingUsers(true);
      try {
        const response = await fetch(
          `/api/users/search?q=${encodeURIComponent(shareSearchQuery)}&limit=20`
        );

        if (response.ok) {
          const data = await response.json();
          setSearchResults(Array.isArray(data.users) ? data.users : []);
        } else {
          console.error("Failed to search users:", response.status);
          setSearchResults([]);
        }
      } catch (err) {
        console.error("Error searching users:", err);
        setSearchResults([]);
      } finally {
        setIsSearchingUsers(false);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [shareSearchQuery]);

  // Determine which users to display
  const usersToDisplay = React.useMemo(() => {
    if (shareSearchQuery.trim()) {
      return searchResults;
    }
    return following;
  }, [shareSearchQuery, searchResults, following]);

  const handleCopyLink = async () => {
    try {
      const url = window.location.href;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied to clipboard!");
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = url;
        textArea.style.position = "fixed";
        textArea.style.opacity = "0";
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
        toast.success("Link copied to clipboard!");
      }
    } catch (err) {
      console.error("Error copying link:", err);
      toast.error("Failed to copy link");
    }
  };

  const handleShareToSocial = (platform: string) => {
    try {
      const url = encodeURIComponent(window.location.href);
      const title = encodeURIComponent(book?.volumeInfo?.title || "Check out this book");
      let shareUrl = "";

      switch (platform) {
        case "whatsapp":
          shareUrl = `https://wa.me/?text=${title}%20${url}`;
          break;
        case "messenger":
          shareUrl = `https://www.facebook.com/dialog/send?link=${url}&app_id=YOUR_APP_ID`;
          break;
        case "facebook":
          shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${url}`;
          break;
        case "x":
          shareUrl = `https://twitter.com/intent/tweet?url=${url}&text=${title}`;
          break;
      }

      if (shareUrl) {
        const opened = window.open(shareUrl, "_blank", "width=600,height=400");
        if (!opened) {
          toast.error("Popup blocked. Please allow popups for this site.");
        }
      }
    } catch (err) {
      console.error("Error sharing to social:", err);
      toast.error("Failed to share");
    }
  };

  const handleSendToUser = async (targetUsername: string) => {
    if (!book || !user?.username) return;

    try {
      const bookId = book._id || book.bookId || book.id;
      if (!bookId) {
        toast.error("Book ID not found");
        return;
      }

      const url = `/api/books/${encodeURIComponent(bookId as string)}/share`;
      console.log("Sharing book to user:", { bookId, targetUsername, url });

      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUsername: targetUsername,
        }),
      });

      if (response.ok) {
        toast.success(`Book shared with @${targetUsername}!`);
      } else {
        type ErrorResponse = {
          error?: string;
          details?: string;
        };
        let error: ErrorResponse = {};
        try {
          const contentType = response.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            const text = await response.text();
            error = text ? JSON.parse(text) as ErrorResponse : {};
          } else {
            error = { error: `Failed to share book (${response.status})` };
          }
        } catch (e) {
          console.error("Failed to parse error response:", e);
          error = { error: `Failed to share book (${response.status})` };
        }
        console.error("Share book error response:", error, "Status:", response.status);
        toast.error(error.error || error.details || `Failed to share book (${response.status})`);
      }
    } catch (err) {
      console.error("Error sharing book:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to share book";
      toast.error(errorMessage);
    }
  };

  // Fetch carousel data when book is loaded
  React.useEffect(() => {
    if (!book || (!book._id && !book.bookId)) return;

    const fetchCarousels = async () => {
      try {
        const bookId = book._id || book.bookId;
        const primaryAuthor = book.volumeInfo?.authors?.[0];

        const promises: Promise<void>[] = [];

        if (primaryAuthor) {
          promises.push(
            fetch(`/api/books/by-author?author=${encodeURIComponent(primaryAuthor)}&excludeBookId=${bookId}&limit=20`)
              .then(res => res.ok ? res.json() : { books: [] })
              .then(data => setAuthorBooks(data.books || []))
              .catch(() => {
                setAuthorBooks([]);
              })
          );
        }

        const uniqueAuthors = Array.from(
          new Set((book.volumeInfo?.authors ?? []).filter(Boolean))
        );
        if (uniqueAuthors.length > 0) {
          promises.push(
            Promise.all(
              uniqueAuthors.map(async (a) => {
                try {
                  const res = await fetch(`/api/authors/info?name=${encodeURIComponent(a)}`);
                  if (!res.ok) return null;
                  const data = (await res.json()) as AuthorBio;
                  return [a, data] as const;
                } catch {
                  return null;
                }
              })
            ).then((entries) => {
              const map: Record<string, AuthorBio> = {};
              for (const e of entries) if (e) map[e[0]] = e[1];
              setAuthorBios(map);
            })
          );
        }

        await Promise.all(promises);
      } catch {
        // Error already logged in individual catch blocks
      }
    };

    fetchCarousels();
  }, [book]);

  // Recommendations are for signed-in readers only; signed-out visitors keep the author shelf.
  const similarForId = book?._id || book?.bookId;
  React.useEffect(() => {
    if (!similarForId || !isAuthenticated) {
      setSimilarBooks([]);
      return;
    }
    let live = true;
    fetch(`/api/recommendations/similar/${similarForId}?limit=20`)
      .then((res) => (res.ok ? res.json() : { books: [] }))
      .then((data) => live && setSimilarBooks(data.books || []))
      .catch(() => live && setSimilarBooks([]));
    return () => {
      live = false;
    };
  }, [similarForId, isAuthenticated]);

  const header = isMobile ? <Header minimalMobile /> : <HomeLayoutHeader />;

  if (loading) {
    return (
      <main className="min-h-screen overflow-x-clip bg-background [overflow-anchor:none]">
        {header}
        <div className="pt-16">
          <BookPageSkeleton />
        </div>
      </main>
    );
  }

  if (error || !book) {
    return <NotFoundPage />;
  }

  const { volumeInfo } = book;
  const coverImage = coverOf(book);

  const formatPublishedDate = (dateStr?: string) => {
    if (!dateStr) return null;
    try {
      const parts = dateStr.split("-");
      if (parts.length === 1) {
        return dateStr;
      } else if (parts.length === 2) {
        const date = new Date(`${dateStr}-01`);
        return format(date, "MMMM yyyy");
      } else {
        const date = new Date(dateStr);
        return format(date, "MMMM d, yyyy");
      }
    } catch {
      return dateStr;
    }
  };

  const publishedDate = formatPublishedDate(volumeInfo.publishedDate);

  const structuredData = book
    ? {
        "@context": "https://schema.org",
        "@type": "Book",
        name: book.volumeInfo.title,
        author:
          book.volumeInfo.authors?.map((author: string) => ({
            "@type": "Person",
            name: author,
          })) || [],
        publisher: book.volumeInfo.publisher
          ? {
              "@type": "Organization",
              name: book.volumeInfo.publisher,
            }
          : undefined,
        datePublished: book.volumeInfo.publishedDate,
        description: book.volumeInfo.description
          ? stripHtmlTags(book.volumeInfo.description).substring(0, 500)
          : undefined,
        image:
          book.volumeInfo.imageLinks?.large ||
          book.volumeInfo.imageLinks?.medium ||
          book.volumeInfo.imageLinks?.thumbnail,
        numberOfPages: book.volumeInfo.pageCount,
        inLanguage: book.volumeInfo.language,
        genre: book.volumeInfo.categories,
        isbn:
          book.id && /^(\d{10}|\d{13})$/.test(book.id) ? book.id : undefined,
        aggregateRating:
          book.volumeInfo.averageRating && book.volumeInfo.ratingsCount
            ? {
                "@type": "AggregateRating",
                ratingValue: book.volumeInfo.averageRating,
                reviewCount: book.volumeInfo.ratingsCount,
                bestRating: 5,
                worstRating: 1,
              }
            : undefined,
        url: `https://paperboxd.in/b/${slug}`,
      }
    : null;

  // ── Extracted handlers ────────────────────────────────────────────────────

  function handleLike() {
    if (!isAuthenticated) {
      setSignupAction("like");
      setShowSignupPrompt(true);
      return;
    }
    if (!user?.username || !book) return;

    const isOpenLibraryId = book.id?.startsWith("OL") || book.id?.startsWith("/works/");
    const canonicalId = String(book.id || book._id || book.bookId || "");
    const isbnDigits = extractIsbnDigitsForResolve(book);
    const googleVol = extractGoogleVolumeIdForResolve(book);
    const likeBody: Record<string, unknown> = { type: "liked", bookId: canonicalId };
    if (isbnDigits) likeBody.isbndbId = isbnDigits;
    if (isOpenLibraryId && book.id) likeBody.openLibraryId = book.id;
    if (googleVol && !isbnDigits) likeBody.googleBooksId = googleVol;
    if (!canonicalId && !likeBody.isbndbId && !likeBody.openLibraryId && !likeBody.googleBooksId) {
      toast.error("Missing book identifiers — cannot update likes.");
      return;
    }

    const prev = isLiked;
    const next = !prev;
    setIsLiked(next);

    const url = `/api/users/${encodeURIComponent(user.username)}/books`;
    void (async () => {
      try {
        const response = await fetch(url, {
          method: next ? "POST" : "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(likeBody),
        });
        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          toast.error(typeof err?.error === "string" ? err.error : "Could not update like");
          setIsLiked(prev);
        }
      } catch {
        toast.error("Could not update like");
        setIsLiked(prev);
      }
    })();
  }

  /**
   * The end of the reading loop: the finish moment (rate → note → who else
   * loved it → what next). See FinishDialog.
   */
  function celebrateFinish(bookId: string) {
    track("book_finished", {}, bookId);
    setShowFinish(true);
  }

  /**
   * One shelf at a time, as on the server. Tapping the shelf the book is on
   * takes it off your shelves (the row, and its page, go with it).
   */
  function handleShelf(target: NonNullable<Shelf>) {
    if (!isAuthenticated) {
      setSignupAction(target);
      setShowSignupPrompt(true);
      return;
    }
    if (!user?.username || !book) return;
    const username = user.username;

    const isOpenLibraryId = book.id?.startsWith("OL") || book.id?.startsWith("/works/");
    const canonicalId = String(book.id || book._id || book.bookId || "");
    const isbnDigits = extractIsbnDigitsForResolve(book);
    const googleVol = extractGoogleVolumeIdForResolve(book);

    const prevShelf = shelf;
    const prevPages = pagesRead;
    const next: Shelf = shownShelf === target ? null : target;
    setShelf(next);
    if (!next) setPagesRead(0);

    const body: Record<string, unknown> = { type: next ? SHELF_TYPE[next] : "bookshelf", bookId: canonicalId };
    if (isbnDigits) body.isbndbId = isbnDigits;
    if (isOpenLibraryId && book.id) body.openLibraryId = book.id;
    if (googleVol && !isbnDigits) body.googleBooksId = googleVol;
    if (next === "read") body.finishedOn = new Date().toISOString();

    const revert = (message: string) => {
      toast.error(message);
      setShelf(prevShelf);
      setPagesRead(prevPages);
    };

    void (async () => {
      try {
        const response = await fetch(`/api/users/${encodeURIComponent(username)}/books`, {
          method: next ? "POST" : "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          return revert(typeof err?.error === "string" ? err.error : "Could not update your shelf");
        }
        if (next === "read") celebrateFinish(canonicalId);
        if (next === "to-read") {
          // Saving a book was silent too — the start of the loop deserves the
          // same acknowledgement as the end of it.
          track("book_added_to_shelf", {}, canonicalId);
          toast.success("Saved to your TBR.", {
            description: "It'll be waiting on your home page.",
          });
        }
        if (next) void celebrateStreakIfFirstLog(username);
      } catch {
        revert("Could not update your shelf");
      }
    })();
  }

  async function handleProgressChange(newPagesRead: number) {
    if (!user?.username || !book || isUpdatingProgress) return;

    const prevPagesRead = pagesRead;
    const prevShelf = shelf;
    setPagesRead(newPagesRead);
    // The server files a part-read book as to-read (shown as Reading).
    if (newPagesRead > 0) setShelf("to-read");

    setIsUpdatingProgress(true);
    try {
      const bookId = book.id || book._id || book.bookId;
      if (!bookId) return;

      const response = await fetch(
        `/api/users/${encodeURIComponent(user?.username)}/reading-progress`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookId: bookId,
            pagesRead: newPagesRead,
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        if (data.isComplete) {
          setShelf("read"); // the server shelves it as read on the last page
          celebrateFinish(String(book.id || book._id || book.bookId || ""));
        }
        // Only forward progress is a log; correcting a page count down is not.
        if (newPagesRead > prevPagesRead) void celebrateStreakIfFirstLog(user.username);
      } else {
        setPagesRead(prevPagesRead);
        setShelf(prevShelf);
        toast.error("Failed to update reading progress");
      }
    } catch (err) {
      console.error("Error updating reading progress:", err);
      setPagesRead(prevPagesRead);
      setShelf(prevShelf);
      toast.error("Failed to update reading progress");
    } finally {
      setIsUpdatingProgress(false);
    }
  }

  // ── Derived values ────────────────────────────────────────────────────────
  const authors = Array.from(new Set((volumeInfo.authors ?? []).filter(Boolean)));
  const primaryAuthor = authors[0] ?? "";
  const pageCount = volumeInfo.pageCount ?? 0;
  const readTimeMin = pageCount > 0 ? Math.round((pageCount / 40) * 60) : 0;
  const readTimeH = Math.floor(readTimeMin / 60);
  const readTimeM = readTimeMin % 60;
  const readTimeStr = readTimeH > 0 ? `${readTimeH}h ${readTimeM}m` : `${readTimeM}m`;
  const year = volumeInfo.publishedDate?.slice(0, 4);
  const metaBits = [year, pageCount > 0 ? `${pageCount} pages` : null, pageCount > 0 ? `~${readTimeStr} read` : null].filter(Boolean) as string[];

  // Breaks become spaces before tags go, or "Bestseller<br>Winner" reads "BestsellerWinner".
  const descriptionRaw = volumeInfo.description
    ? stripHtmlTags(volumeInfo.description.replace(/<br\s*\/?>|<\/p>/gi, " "))
    : "";
  const descLong = descriptionRaw.length > 320;

  const bookKey = String(book._id || book.bookId || book.id || "");

  // Rating/review gate — finishing the book counts on its own, since a book with
  // no known page count can never accumulate logged pages. Mirrors canRateEntry
  // on the backend, which enforces it.
  const canRate = isInBookshelf || pagesRead >= MIN_PAGES_TO_RATE;

  const showProgress = isAuthenticated && pageCount > 0 && !isInBookshelf;

  function promptSignup(action: GateAction) {
    setSignupAction(action);
    setShowSignupPrompt(true);
  }

  /** Reading is a status of its own; the progress row logs the pages. */
  function handleReading() {
    if (shownShelf !== "reading") handleShelf("reading");
    progressRef.current?.querySelector<HTMLElement>("[role=slider]")?.focus();
  }

  const shelfOptions = [
    {
      label: "Want to read",
      pressed: shownShelf === "to-read",
      onClick: () => handleShelf("to-read"),
      // Logged pages keep a book on Reading, and clearing them would rewrite the
      // reading log, so that never happens as a side effect of this button.
      disabled: pagesRead > 0,
      title: pagesRead > 0 ? "You've logged pages. Set your page back to 0 to move it here." : undefined,
    },
    { label: "Reading", pressed: shownShelf === "reading", onClick: handleReading },
    { label: "Finished", pressed: shownShelf === "read", onClick: () => handleShelf("read") },
  ];
  const shelfIndex = shelfOptions.findIndex((o) => o.pressed);

  const openAddToList = () => (isAuthenticated ? setShowAddToList(true) : promptSignup("list"));
  const openShare = () => (isAuthenticated ? setIsShareOpen(true) : promptSignup("share"));
  const goBack = () => (window.history.length > 1 ? router.back() : router.push("/"));

  const details = (
    [
      ["Publisher", volumeInfo.publisher],
      ["Published", publishedDate],
      ["Pages", pageCount > 0 ? <span className="cw-num">{pageCount}</span> : null],
      ["Reading time", pageCount > 0 ? `~${readTimeStr}` : null],
      ["Language", languageName(volumeInfo.language)],
      ["Categories", volumeInfo.categories?.slice(0, 3).join(", ")],
      [
        "Publisher rating",
        volumeInfo.averageRating ? <><span className="cw-num">{oneDecimal(volumeInfo.averageRating)}</span> · Google Books</> : null,
      ],
    ] as [string, React.ReactNode][]
  ).filter(([, v]) => !!v);
  const hasHistogram = social.readers.histogram.some(Boolean);

  return (
    <main className="min-h-screen overflow-x-clip bg-background [overflow-anchor:none]">
      {structuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      )}

      {header}

      <div className="pt-16">
        {/* ══ HERO ══ cover-tinted band, cover, title; actions on the paper below */}
        <div className="cw-wrap">
          <section
            className="cw-bk-hero"
            style={tint ? ({ "--tint": tint.bg, "--on-tint": tint.fg } as React.CSSProperties) : undefined}
          >
            <div className="cw-bk-band" aria-hidden />
            <button type="button" onClick={goBack} className="cw-bk-crumb">
              <ArrowLeft className="h-[15px] w-[15px]" aria-hidden />
              Back
            </button>

            <div className="cw-bk-cover">
              <Cover
                src={coverImage}
                title={volumeInfo.title}
                author={primaryAuthor}
                alt={primaryAuthor ? `${volumeInfo.title} by ${primaryAuthor}` : volumeInfo.title}
                sizes="250px"
              />
            </div>

            <div className="cw-bk-title">
              {volumeInfo.categories?.[0] && <p className="cw-label">{volumeInfo.categories[0].split(",")[0]}</p>}
              <h1 className="cw-h1">{volumeInfo.title}</h1>
              {volumeInfo.subtitle && <p className="cw-lead cw-bk-sub">{volumeInfo.subtitle}</p>}
              {(authors.length > 0 || metaBits.length > 0) && (
                <p className="cw-bk-sub text-[17px] leading-normal">
                  {authors.map((a, i) => (
                    <React.Fragment key={a}>
                      {i > 0 && ", "}
                      <Link href={`/authors/${encodeURIComponent(a)}`}>{a}</Link>
                    </React.Fragment>
                  ))}
                  {authors.length > 0 && metaBits.length > 0 && " · "}
                  {metaBits.join(" · ")}
                </p>
              )}
              <HeroRating
                social={social}
                publisherRating={volumeInfo.averageRating}
                publisherRatingsCount={volumeInfo.ratingsCount}
                className="cw-bk-sub"
              />
            </div>

            <div className="cw-bk-actions">
              <div className="flex flex-wrap items-center gap-3">
                <div className="cw-seg w-[400px] max-w-full" role="group" aria-label="Your shelf">
                  <span
                    className="cw-seg-ind"
                    style={{
                      width: "calc((100% - 8px) / 3)",
                      transform: `translateX(${Math.max(shelfIndex, 0) * 100}%)`,
                      opacity: shelfIndex < 0 ? 0 : 1,
                    }}
                  />
                  {shelfOptions.map((o) => (
                    <button
                      key={o.label}
                      type="button"
                      aria-pressed={o.pressed}
                      onClick={o.onClick}
                      disabled={o.disabled}
                      title={o.title}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={openAddToList} className="cw-btn cw-btn-line">
                  <ListPlus className="h-[15px] w-[15px]" aria-hidden />
                  Add to list
                </button>
                <button
                  type="button"
                  onClick={handleLike}
                  aria-pressed={isLiked}
                  aria-label={isLiked ? "Unlike" : "Like"}
                  className="cw-btn cw-btn-line cw-btn-icon"
                >
                  <Heart className={cn("h-[18px] w-[18px]", isLiked && "fill-current")} />
                </button>
                <button type="button" onClick={openShare} aria-label="Send to a friend" className="cw-btn cw-btn-line cw-btn-icon">
                  <Send className="h-[18px] w-[18px]" />
                </button>
                <button type="button" onClick={handleCopyLink} aria-label="Copy link" className="cw-btn cw-btn-line cw-btn-icon">
                  <Share className="h-[18px] w-[18px]" />
                </button>
              </div>

              {showProgress && (
                <div ref={progressRef} className="cw-fadeUp">
                  <ProgressRow
                    pageCount={pageCount}
                    pagesRead={pagesRead}
                    onProgressChange={handleProgressChange}
                    xp={pageCount * 2}
                  />
                </div>
              )}

              <div id="your-rating" className="flex scroll-mt-28 flex-wrap items-start gap-x-3 gap-y-1">
                <span className="flex h-11 items-center text-[13.5px] text-muted-foreground">Your rating</span>
                <div className="min-w-[240px] max-w-[520px] flex-1">
                  {isAuthenticated ? (
                    <StarRating bookId={bookKey} username={user?.username ?? null} currentUserId={user?.id} canRate={canRate} />
                  ) : (
                    <button type="button" onClick={() => promptSignup("rate")} aria-label="Rate this book" className="-ml-[7px] flex items-center">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <span key={s} className="grid h-11 w-11 place-items-center">
                          <Star className="h-[30px] w-[30px] fill-surface-3 text-surface-3" />
                        </span>
                      ))}
                    </button>
                  )}
                </div>
              </div>

              <ProofStrip social={social} />

              {/* Why you'll like this: the same sentence the home feed would
                  put under this book, so every surface says one thing. */}
              {fit?.reason && (
                <div className="cw-card max-w-[640px] px-5 py-4">
                  <p className="cw-label">Why you’ll like this</p>
                  <p className="mt-1 text-[17px] leading-snug tracking-[-0.01em]">{fit.reason}</p>
                  {fit.confidence && <p className="mt-1 text-[13px] text-muted-foreground">{fit.confidence}</p>}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* ══ BODY ══ main column + details aside, then shelves */}
        <div className="cw-wrap pt-14 pb-32 md:pb-24">
          <div className="flex flex-wrap items-start gap-10">
            <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-12">
              {descriptionRaw && (
                <section className="flex flex-col gap-4">
                  <h2 className="cw-h2">About</h2>
                  <p className={cn("cw-lead max-w-[68ch]", descLong && !descExpanded && "cw-clamp3")}>
                    {descriptionRaw}
                  </p>
                  {descLong && (
                    <button type="button" onClick={() => setDescExpanded((v) => !v)} className="cw-link self-start">
                      {descExpanded ? "Show less" : "Read more"}
                    </button>
                  )}
                </section>
              )}

              <ReviewsList
                bookId={bookKey}
                currentUserId={user?.id}
                currentUsername={user?.username}
                onWrite={isAuthenticated ? () => setShowDiaryEditor(true) : () => promptSignup("write")}
                writeLabel={existingDiaryContent ? "Edit your note" : undefined}
              />

              <BookLists social={social} loaded={socialLoaded} />

              {authors.length > 0 && (
                <section className="flex flex-col gap-6">
                  <h2 className="cw-h2">{authors.length > 1 ? "About the authors" : "About the author"}</h2>
                  {authors.map((author) => {
                    const bio = authorBios[author];
                    const bookCount = author === primaryAuthor ? authorBooks.length : 0;
                    const extract = bio?.extract ?? "";
                    const EXTRACT_LIMIT = 500;
                    const isExpanded = expandedBios.has(author);
                    const canToggle = extract.length > EXTRACT_LIMIT;
                    const shownExtract =
                      isExpanded || !canToggle ? extract : extract.slice(0, EXTRACT_LIMIT).trimEnd() + "…";
                    const toggleExtract = () =>
                      setExpandedBios((prev) => {
                        const next = new Set(prev);
                        if (next.has(author)) next.delete(author);
                        else next.add(author);
                        return next;
                      });
                    return (
                      <div key={author} className="flex items-start gap-4">
                        {bio?.found && bio.photo_url ? (
                          <span className="cw-av !h-16 !w-16">
                            <Image src={bio.photo_url} alt="" width={64} height={64} unoptimized />
                          </span>
                        ) : (
                          <span className="cw-av !h-16 !w-16 text-xl" style={{ background: avatarBg(author) }}>
                            {getInitials(author)}
                          </span>
                        )}
                        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                          <h3 className="cw-h3">{author}</h3>
                          {bio?.description && <p className="cw-label">{bio.description}</p>}
                          {extract ? (
                            <p className="cw-body whitespace-pre-line">
                              {shownExtract}
                              {canToggle && (
                                <button
                                  type="button"
                                  onClick={toggleExtract}
                                  className="ml-2 font-medium underline underline-offset-[3px]"
                                >
                                  {isExpanded ? "Show less" : "Read more"}
                                </button>
                              )}
                            </p>
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              {bookCount > 0
                                ? `${bookCount} book${bookCount !== 1 ? "s" : ""} on Paperboxd.`
                                : "No bio available yet."}
                            </p>
                          )}
                          <div className="mt-1 flex flex-wrap gap-5">
                            <Link href={`/authors/${encodeURIComponent(author)}`} className="cw-link">
                              Author page <ArrowRight className="h-[15px] w-[15px]" aria-hidden />
                            </Link>
                            {bio?.wikipedia_url && (
                              <a href={bio.wikipedia_url} target="_blank" rel="noopener noreferrer" className="cw-link">
                                Wikipedia <ArrowUpRight className="h-[15px] w-[15px]" aria-hidden />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </section>
              )}
            </div>

            <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-6">
              {(details.length > 0 || hasHistogram) && (
                <section className="cw-card p-[22px]">
                  <h2 className="cw-h3 mb-3.5">Details</h2>
                  {details.length > 0 && (
                    <dl className="cw-dl">
                      {details.map(([k, v]) => (
                        <React.Fragment key={k}>
                          <dt>{k}</dt>
                          <dd>{v}</dd>
                        </React.Fragment>
                      ))}
                    </dl>
                  )}
                  {hasHistogram && (
                    <div className={cn("flex flex-col gap-2", details.length > 0 && "mt-5 border-t border-border pt-4")}>
                      <span className="cw-label">Paperboxd ratings</span>
                      <RatingBars social={social} />
                    </div>
                  )}
                </section>
              )}
              <ReadNowSection links={book.read_links} slug={slug} />
              <section className="cw-panel flex flex-col gap-2 p-[22px]">
                <span className="cw-label">Your highlights</span>
                <p className="text-[13.5px] text-muted-foreground">Coming soon. Passages you highlight will collect here.</p>
              </section>
            </aside>
          </div>

          {authorBooks.length > 0 && primaryAuthor && (
            <BookCarousel className="pt-14" title="More by the author" subtitle={primaryAuthor} books={authorBooks} />
          )}
          {similarBooks.length > 0 && (
            <BookCarousel className="pt-14" title="More like this" subtitle={`Similar to ${volumeInfo.title}`} books={similarBooks} />
          )}
        </div>
      </div>

      {/* ══ MOBILE ACTION BAR ══ signed out only: signed in, the mobile dock owns
          the bottom edge and the hero's shelf control covers these actions. */}
      {!isAuthenticated && (
      <div className="fixed inset-x-0 bottom-0 z-50 flex items-center gap-2 border-t border-border bg-background/90 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),12px)] backdrop-blur-xl md:hidden">
        <button
          type="button"
          onClick={handleLike}
          aria-pressed={isLiked}
          aria-label={isLiked ? "Unlike" : "Like"}
          className="cw-btn cw-btn-line cw-btn-icon"
        >
          <Heart className={cn("h-5 w-5", isLiked && "fill-current")} />
        </button>
        <button type="button" onClick={() => handleShelf("read")} className="cw-btn cw-btn-ink flex-1">
          {isInBookshelf ? (
            <>
              <Check className="h-4 w-4" aria-hidden /> Finished
            </>
          ) : (
            "Mark as finished"
          )}
        </button>
        <button
          type="button"
          onClick={() => promptSignup("rate")}
          aria-label="Rate it"
          className="cw-btn cw-btn-line cw-btn-icon"
        >
          <Star className="h-5 w-5" />
        </button>
        <button type="button" onClick={openShare} aria-label="Send to a friend" className="cw-btn cw-btn-line cw-btn-icon">
          <Send className="h-5 w-5" />
        </button>
      </div>
      )}

      {/* ══ DIALOGS ══ */}
      <SignupGate
        open={showSignupPrompt}
        onOpenChange={setShowSignupPrompt}
        action={signupAction}
        book={{ title: volumeInfo.title, cover: coverImage }}
        tint={tint?.bg}
      />

      {book && user?.username && (
        <>
        <FinishDialog
          open={showFinish}
          onOpenChange={setShowFinish}
          bookId={bookKey}
          bookTitle={book.volumeInfo.title}
          bookAuthor={primaryAuthor}
          bookCover={coverImage}
          startedAt={startedAt}
          pageCount={pageCount}
          username={user?.username ?? null}
          userId={user?.id}
          canRate={canRate}
          friends={social.friends}
          similar={similarBooks.map((sb) => {
            const b = sb as unknown as { id?: string; _id?: string; title?: string; cover?: string; volumeInfo?: { title?: string; imageLinks?: { thumbnail?: string } } };
            return { id: String(b.id || b._id || ""), title: b.volumeInfo?.title ?? b.title ?? "Untitled", cover: b.volumeInfo?.imageLinks?.thumbnail ?? b.cover ?? "" };
          }).filter((b) => b.id)}
          onWriteNote={() => setShowDiaryEditor(true)}
        />
        <DiaryEditorDialog
          open={showDiaryEditor}
          onOpenChange={setShowDiaryEditor}
          bookId={(book.bookId || book.id) as string}
          bookTitle={book.volumeInfo.title}
          bookAuthor={book.volumeInfo.authors?.[0] || "Unknown Author"}
          bookCover={
            book.volumeInfo.imageLinks?.thumbnail ||
            book.volumeInfo.imageLinks?.smallThumbnail ||
            book.volumeInfo.imageLinks?.medium
          }
          initialContent={existingDiaryContent}
          username={user?.username}
          onSave={() => {
            if (user?.username) {
              fetch(`/api/users/${encodeURIComponent(user?.username)}/thoughts?limit=50`)
                .then((res) => res.json())
                .then((data: { thoughts?: Array<{ bookId: string | null; content: string; repostedBy: unknown }> }) => {
                  const bookId = book._id || book.bookId || book.id;
                  const existingEntry = data.thoughts?.find((entry) => {
                    return (
                      !entry.repostedBy &&
                      (entry.bookId === bookId?.toString() || (book.id && entry.bookId === book.id))
                    );
                  });
                  if (existingEntry) {
                    setExistingDiaryContent(existingEntry.content || "");
                  }
                })
                .catch(() => {
                  // Error already logged
                });
            }
          }}
        />
        </>
      )}

      {/* Add to List Dialog */}
      {book && user?.username && (
        <AddToListDialog
          open={showAddToList}
          onOpenChange={setShowAddToList}
          username={user.username}
          bookId={bookKey}
          isbndbId={extractIsbnDigitsForResolve(book)}
          openLibraryId={
            book.id?.startsWith("OL") || book.id?.startsWith("/works/")
              ? book.id
              : undefined
          }
          bookTitle={book.volumeInfo.title}
        />
      )}

      {/* Share Dialog */}
      <Dialog open={isShareOpen} onOpenChange={setIsShareOpen}>
        <DialogContent className="max-w-md max-h-[80vh] p-0 flex flex-col">
          <div className="p-6 flex flex-col min-w-0 flex-1 overflow-hidden">
            <DialogHeader className="flex-shrink-0">
              <DialogTitle>Share</DialogTitle>
            </DialogHeader>

            {/* Quick Share Options */}
            <div className="flex gap-4 mt-6 mb-6 justify-center">
              <button
                onClick={handleCopyLink}
                className="flex flex-col items-center gap-2 hover:opacity-70 transition-opacity"
              >
                <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                  <Link2 className="h-6 w-6 text-foreground" />
                </div>
                <span className="text-xs text-muted-foreground">Copy link</span>
              </button>
              <button
                onClick={() => handleShareToSocial("whatsapp")}
                className="flex flex-col items-center gap-2 hover:opacity-70 transition-opacity"
              >
                <div className="h-12 w-12 rounded-full bg-[#25D366] flex items-center justify-center">
                  <svg className="h-6 w-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
                  </svg>
                </div>
                <span className="text-xs text-muted-foreground">WhatsApp</span>
              </button>
              <button
                onClick={() => handleShareToSocial("messenger")}
                className="flex flex-col items-center gap-2 hover:opacity-70 transition-opacity"
              >
                <div className="h-12 w-12 rounded-full bg-gradient-to-br from-[#0084FF] to-[#006AFF] flex items-center justify-center">
                  <svg className="h-6 w-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.568 8.16l-1.97 9.272c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.14.18-.357.295-.6.295-.002 0-.003 0-.005 0l.213-3.054 5.56-5.022c.24-.213-.054-.334-.373-.12l-6.87 4.326-2.96-.924c-.64-.203-.658-.64.135-.954l11.566-4.458c.538-.196 1.006.128.832.941z" />
                  </svg>
                </div>
                <span className="text-xs text-muted-foreground">Messenger</span>
              </button>
              <button
                onClick={() => handleShareToSocial("facebook")}
                className="flex flex-col items-center gap-2 hover:opacity-70 transition-opacity"
              >
                <div className="h-12 w-12 rounded-full bg-[#1877F2] flex items-center justify-center">
                  <svg className="h-6 w-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                </div>
                <span className="text-xs text-muted-foreground">Facebook</span>
              </button>
              <button
                onClick={() => handleShareToSocial("x")}
                className="flex flex-col items-center gap-2 hover:opacity-70 transition-opacity"
              >
                <div className="h-12 w-12 rounded-full bg-black dark:bg-white flex items-center justify-center">
                  <svg className="h-6 w-6 text-white dark:text-black" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </div>
                <span className="text-xs text-muted-foreground">X</span>
              </button>
            </div>

            <div className="border-t border-border my-4" />

            {/* Search Bar */}
            <div className="flex-shrink-0 mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground z-10 pointer-events-none" />
                <Input
                  placeholder="Search by username or name"
                  value={shareSearchQuery}
                  onChange={(e) => setShareSearchQuery(e.target.value)}
                  className="w-full !pl-10 pr-4 focus-visible:border-foreground dark:focus-visible:border-white"
                />
              </div>
            </div>

            {/* User List */}
            <div className="flex-1 min-h-0 overflow-y-auto">
              {(isLoadingFollowing && !shareSearchQuery.trim()) ||
              (isSearchingUsers && shareSearchQuery.trim()) ? (
                <div className="flex items-center justify-center py-8">
                  <p className="text-muted-foreground">Loading...</p>
                </div>
              ) : usersToDisplay.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <p className="text-muted-foreground">
                    {shareSearchQuery.trim() ? "No users found" : "No people to share with"}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {usersToDisplay.map((shareUser) => {
                    const avatar = shareUser.avatar || DEFAULT_AVATAR;
                    const initials =
                      shareUser.name
                        ?.split(" ")
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase()
                        .slice(0, 2) ||
                      shareUser.username?.[0]?.toUpperCase() ||
                      "?";

                    return (
                      <div
                        key={shareUser.id}
                        className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="relative h-10 w-10 flex-shrink-0 rounded-full overflow-hidden bg-muted">
                          {shareUser.avatar ? (
                            <Image
                              src={avatar}
                              alt={shareUser.name || shareUser.username}
                              fill
                              className="object-cover"
                              sizes="40px"
                            />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-sm font-medium text-foreground">
                              {initials}
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-foreground truncate">
                            {shareUser.name || shareUser.username}
                          </p>
                          <p className="text-sm text-muted-foreground truncate">
                            @{shareUser.username}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleSendToUser(shareUser.username)}
                          className="flex-shrink-0"
                        >
                          <Send className="h-4 w-4 mr-1" />
                          Send
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
