"use client";

import React, { Suspense } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Bookmark } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { HomeLayoutHeader } from "@/components/ui/layout/home-layout-header";
import { Cover } from "@/components/ui/shared/cover";
import { Spinner } from "@/components/ui/shared/spinner";
import { EmptyState } from "@/components/ui/shared/empty-state";
import { NowEventCard } from "@/components/ui/home/authenticated-home";
import { celebrateStreakIfFirstLog } from "@/components/ui/features/streak-takeover";
import { useCommunity, type CommunityList, type NowCard } from "@/hooks/use-community";
import { useFeed } from "@/hooks/use-feed";
import { trackRecClick } from "@/hooks/use-rec-impression";
import { track } from "@/lib/analytics";
import {
  SHELVES,
  bookHref,
  mapBook,
  mapCommunityBooks,
  mapFeedBook,
  moduleShelfKey,
  type BookItem,
} from "@/components/ui/home/shelves";

/**
 * Explore (canvas project/Feed.dc.html): every shelf that used to crowd the
 * home page, one chip each. `?shelf=` picks the chip so home can deep-link.
 */

const POOL_TYPES = ["recommended", "friends", "favorites", "authors", "genres"] as const;
/** Shelves built from recommendations: they count impressions and clicks. */
const REC_SHELVES = new Set(["for-you", "taste", "friends", "worth"]);
/** Shelves "Show more" can extend (random isbndb pages, as before). */
const MORE_SHELVES = new Set(["for-you", "discover"]);

type Chip = { key: string; label: string; blurb: string; books: BookItem[] | null };
type Cell = { kind: "book"; book: BookItem } | { kind: "now"; c: NowCard } | { kind: "list"; l: CommunityList };

function ExploreGridSkeleton() {
  return (
    <div className="cw-ex" aria-busy="true" aria-label="Loading books">
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i}>
          <span className="pb-cover cw-sk !shadow-none" />
          <span className="cw-sk mt-3 block h-3.5 w-4/5 rounded" />
          <span className="cw-sk mt-2 block h-3 w-3/5 rounded" />
        </div>
      ))}
    </div>
  );
}

function ListCard({ l }: { l: CommunityList }) {
  const meta = [l.ownerName || `@${l.username}`, `${l.bookCount} ${l.bookCount === 1 ? "book" : "books"}`, l.saveCount > 0 ? `${l.saveCount} saves` : null].filter(Boolean).join(" · ");
  return (
    <Link href={`/u/${l.username}/lists/${l.id}`} className="cw-wide !p-3.5">
      <span className="cw-collage">
        {l.coverUrls.slice(0, 4).map((src, i) => <Cover key={i} src={src} title={l.title} alt="" sizes="120px" />)}
      </span>
      <div className="cw-cap !mx-1.5 !mt-0 !mb-1">
        <b>{l.title}</b>
        <span>{meta}</span>
      </div>
    </Link>
  );
}

function Explore() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [shelf, setShelf] = React.useState(() => params.get("shelf") || "for-you");
  // The header's Explore link (or back/forward) changes the URL without remounting.
  const urlShelf = params.get("shelf") || "for-you";
  React.useEffect(() => setShelf(urlShelf), [urlShelf]);

  const [byType, setByType] = React.useState<Record<string, BookItem[]>>({});
  const [pool, setPool] = React.useState<BookItem[]>([]);
  const [poolLoading, setPoolLoading] = React.useState(true);
  const [discover, setDiscover] = React.useState<BookItem[] | null>(null);
  const [more, setMore] = React.useState<Record<string, BookItem[]>>({});
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [hasMore, setHasMore] = React.useState(true);
  const [saved, setSaved] = React.useState<Record<string, boolean>>({});

  const isbndbPageRef = React.useRef(Math.floor(Math.random() * 50));
  const isbndbEmptyRef = React.useRef(0);
  const hasLoadedRef = React.useRef(false);

  const { community, loaded: communityLoaded } = useCommunity(isAuthenticated);
  const { feed, loading: feedLoading } = useFeed(isAuthenticated);

  // Redirect if not authenticated
  React.useEffect(() => {
    if (!isLoading && !isAuthenticated) router.replace("/");
  }, [isLoading, isAuthenticated, router]);

  // For you: one shuffled pool of every personal source (as before); each
  // source is also its own chip.
  React.useEffect(() => {
    if (!isAuthenticated || hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    const load = async () => {
      setPoolLoading(true);
      const seen = new Set<string>();
      const all: BookItem[] = [];
      const types: Record<string, BookItem[]> = {};
      await Promise.all(
        POOL_TYPES.map(async (type) => {
          try {
            const res = await fetch(`/api/books/personalized?type=${type}&limit=20`);
            if (!res.ok) return;
            const json = await res.json();
            types[type] = ((json.books || []) as unknown[]).map(mapBook).filter((b): b is BookItem => !!b && !!b.cover);
            for (const b of types[type]) {
              if (seen.has(b.id)) continue;
              seen.add(b.id);
              all.push(b);
            }
          } catch { /* silent */ }
        }),
      );
      for (let i = all.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [all[i], all[j]] = [all[j], all[i]];
      }
      setByType(types);
      setPool(all);
      setPoolLoading(false);
    };
    load();
  }, [isAuthenticated]);

  // Discover: new arrivals and reader favourites (the home's old fallback shelf).
  React.useEffect(() => {
    if (!isAuthenticated) return;
    fetch("/api/books/landing?limit=20")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setDiscover(((d?.books ?? []) as unknown[]).map(mapBook).filter((b): b is BookItem => !!b && !!b.cover)))
      .catch(() => setDiscover([]));
  }, [isAuthenticated]);

  const modules = (feed?.modules ?? []).filter((m) => m.books.length > 0).slice(1);
  const community4 = (b: BookItem[]) => (b.length >= 4 ? b : []);
  const sources: Record<string, BookItem[] | null> = {
    "for-you": poolLoading ? null : pool,
    trending: communityLoaded ? community4(mapCommunityBooks(community.trendingBooks)) : null,
    rising: communityLoaded ? community4(mapCommunityBooks(community.rising)) : null,
    tbr: communityLoaded ? community4(mapCommunityBooks(community.mostTbr)) : null,
    gems: communityLoaded ? community4(mapCommunityBooks(community.hiddenGems)) : null,
    taste: poolLoading ? null : byType.favorites ?? [],
    discover,
    friends: poolLoading ? null : byType.friends ?? [],
    worth: poolLoading ? null : byType.recommended ?? [],
  };
  // A chip shows while its shelf loads and stays only if the shelf has books.
  const chips: Chip[] = [
    ...SHELVES.map((s) => ({ ...s, books: sources[s.key] })),
    ...modules.map((m) => ({
      key: moduleShelfKey(m.kind),
      label: m.title,
      blurb: m.subtitle ?? "",
      books: m.books.map(mapFeedBook).filter((b): b is BookItem => b !== null),
    })),
  ].filter((c) => c.key === "for-you" || c.books === null || c.books.length > 0);
  const active = chips.find((c) => c.key === shelf) ?? chips[0];
  // A deep link to a module chip waits for the feed instead of flashing For you.
  const waiting = active.key !== shelf && shelf.startsWith("m-") && feedLoading;

  const seenIds = new Set<string>();
  const books = [...(active.books ?? []), ...(more[active.key] ?? [])].filter((b) => !seenIds.has(b.id) && !!seenIds.add(b.id));
  const isRec = REC_SHELVES.has(active.key) || active.key.startsWith("m-");

  // Impressions for recommendation shelves, batched once the grid settles (as before).
  const impressionKey = isRec ? `${active.key}:${books.length}` : "";
  React.useEffect(() => {
    if (!impressionKey || books.length === 0) return;
    const items = books.map((b) => ({ book_id: b.id, reason_type: b.reasonType }));
    const t = setTimeout(() => {
      fetch("/api/recommendations/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, event_type: "impression" }),
        keepalive: true,
      }).catch(() => {});
    }, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [impressionKey]);

  const pick = (key: string) => {
    if (key === active.key) return;
    const go = () => setShelf(key);
    // Shared covers glide between shelves; reduced motion turns the animation off in CSS.
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (doc.startViewTransition) doc.startViewTransition(() => flushSync(go));
    else go();
    const url = new URL(window.location.href);
    url.searchParams.set("shelf", key);
    window.history.replaceState(null, "", url);
  };

  const handleLoadMore = async () => {
    if (isLoadingMore || !hasMore) return;
    const key = active.key;
    setIsLoadingMore(true);
    try {
      const existing = new Set(books.map((b) => b.id));
      const next = isbndbPageRef.current + 1;
      const res = await fetch(`/api/books/from-isbndb?page=${next}&limit=20`);
      isbndbPageRef.current = next;
      const fresh = res.ok
        ? (((await res.json()) as { books?: unknown[] }).books ?? []).map(mapBook).filter((b): b is BookItem => !!b && !!b.cover && !existing.has(b.id))
        : [];
      if (fresh.length > 0) {
        setMore((m) => ({ ...m, [key]: [...(m[key] ?? []), ...fresh] }));
        isbndbEmptyRef.current = 0;
      } else {
        isbndbEmptyRef.current += 1;
        if (isbndbEmptyRef.current >= 5) setHasMore(false);
      }
    } catch {
      setHasMore(false);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Save to wall = add to TBR, the same call the book page makes. Optimistic.
  const toggleSave = async (b: BookItem) => {
    if (!user?.username) return;
    const was = !!saved[b.id];
    setSaved((s) => ({ ...s, [b.id]: !was }));
    const body: Record<string, unknown> = { type: "tbr", bookId: b.id };
    if (/^(\d{10}|\d{13})$/.test(b.isbn13 || b.isbn || b.id)) body.isbndbId = b.isbn13 || b.isbn || b.id;
    if (b.id.startsWith("OL") || b.id.startsWith("/works/")) body.openLibraryId = b.id;
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(user.username)}/books`, {
        method: was ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(typeof err?.error === "string" ? err.error : "Could not update your wall");
      }
      if (was) {
        toast("Removed from your wall");
      } else {
        track("book_added_to_shelf", {}, b.id);
        toast.success("Added to your wall", { description: b.title });
        void celebrateStreakIfFirstLog(user.username);
      }
    } catch (e) {
      setSaved((s) => ({ ...s, [b.id]: was }));
      toast.error(e instanceof Error ? e.message : "Could not update your wall");
    }
  };

  // For you interleaves what's happening: "right now" events and public lists, each a wide card.
  const cells: Cell[] = books.map((book) => ({ kind: "book" as const, book }));
  if (active.key === "for-you") {
    const extras: Cell[] = [
      ...community.now.map((c) => ({ kind: "now" as const, c })),
      ...community.lists.filter((l) => l.coverUrls.length > 0).slice(0, 3).map((l) => ({ kind: "list" as const, l })),
    ];
    extras.forEach((x, i) => {
      const at = 4 + i * 9;
      if (at <= cells.length) cells.splice(at, 0, x);
    });
  }

  if (!isLoading && !isAuthenticated) return null;

  return (
    <div className="min-h-screen bg-background">
      <HomeLayoutHeader />
      <main className="cw-wrap pt-[104px] pb-24">
        <div className="mb-6 flex flex-col gap-2">
          <h1 className="cw-h1">Explore</h1>
          <p className="cw-lead">Every shelf that used to crowd your home page, one tap away.</p>
        </div>
        <div className="cw-chips" role="tablist" aria-label="Shelves">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              role="tab"
              id={`tab-${c.key}`}
              aria-selected={c.key === active.key}
              aria-controls="explore-panel"
              onClick={() => pick(c.key)}
              className="cw-chip shrink-0"
            >
              {c.label}
            </button>
          ))}
        </div>
        {active.blurb && <p className="mt-3.5 text-sm text-muted-foreground">{active.blurb}</p>}

        <div id="explore-panel" role="tabpanel" aria-labelledby={`tab-${active.key}`}>
          {isLoading || waiting || active.books === null ? (
            <ExploreGridSkeleton />
          ) : books.length === 0 ? (
            <EmptyState className="mt-10" title="Nothing on this shelf yet" description="Rate and shelve a few books and it fills in." actionLabel="Find a book" actionHref="/search" />
          ) : (
            <div className="cw-ex">
              {cells.map((cell) => {
                if (cell.kind === "now") return <NowEventCard key={`now-${cell.c.kind}-${cell.c.book?.id ?? cell.c.listId ?? cell.c.thoughtId ?? cell.c.username}`} c={cell.c} className="cw-wide" />;
                if (cell.kind === "list") return <ListCard key={`list-${cell.l.id}`} l={cell.l} />;
                const b = cell.book;
                const on = !!saved[b.id];
                return (
                  <div key={b.id} className="cw-itm" style={{ viewTransitionName: `ex-${b.id.replace(/[^a-zA-Z0-9_-]/g, "")}` }}>
                    <Link href={bookHref(b)} onClick={() => isRec && trackRecClick(b.id, b.reasonType)} className="block">
                      <Cover src={b.cover} title={b.title} author={b.authors[0]} sizes="(max-width: 640px) 45vw, (max-width: 1040px) 22vw, 190px" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleSave(b)}
                      aria-pressed={on}
                      aria-label={`${on ? "Remove" : "Save"} ${b.title} ${on ? "from" : "to"} your wall`}
                      className="cw-save"
                    >
                      <Bookmark className="h-4 w-4" fill={on ? "currentColor" : "none"} aria-hidden />
                    </button>
                    <div className="cw-cap">
                      <b title={b.title}>{b.title}</b>
                      <span title={b.label || b.authors[0]}>{b.label || b.authors[0]}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {MORE_SHELVES.has(active.key) && hasMore && books.length > 0 && (
            <div className="mt-12 flex justify-center">
              <button type="button" onClick={handleLoadMore} disabled={isLoadingMore} className="cw-btn cw-btn-line disabled:opacity-60">
                {isLoadingMore && <Spinner />}
                Show more
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function FeedPage() {
  return (
    <Suspense fallback={null}>
      <Explore />
    </Suspense>
  );
}
