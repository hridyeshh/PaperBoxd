"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { ArrowRight, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics";
import { timeAgo } from "@/lib/activity-transform";
import { useCommunity, type NowCard } from "@/hooks/use-community";
import { useFeed, type FeedModule } from "@/hooks/use-feed";
import { Cover } from "@/components/ui/shared/cover";
import { Spinner } from "@/components/ui/shared/spinner";
import { Avatar, Stars } from "@/components/ui/book/social-proof";
import { BookCarousel } from "@/components/ui/home/book-carousel";
import { SuggestedReaders } from "@/components/ui/home/suggested-readers";
import { SurpriseMe } from "@/components/ui/home/surprise-me";
import { DailyCard, DailySection } from "@/components/ui/home/daily";
import { celebrateStreakIfFirstLog } from "@/components/ui/features/streak-takeover";
import {
  SHELVES,
  bookHref,
  mapBook,
  mapCommunityBooks,
  mapFeedBook,
  moduleShelfKey,
  type BookItem,
} from "@/components/ui/home/shelves";

/** Five parts of the day; `null` (before mount) says welcome back. */
function greetingFor(hour: number | null, name: string): string {
  if (hour === null) return `Welcome back, ${name}.`;
  if (hour < 5) return `Still up, ${name}?`;
  if (hour < 12) return `Good morning, ${name}.`;
  if (hour < 17) return `Good afternoon, ${name}.`;
  if (hour < 21) return `Good evening, ${name}.`;
  return `Winding down, ${name}?`;
}

/**
 * Signed-in home (canvas project/Home.dc.html): greeting, your reading, today's
 * Daily, your streak, your people, then two shelves. Every other shelf lives in
 * Explore (/feed), linked from the panel at the bottom.
 */

interface CurrentlyReadingBook {
  bookId: string;
  title: string;
  cover: string;
  author: string;
  currentPage: number;
  totalPages: number;
  updatedAt: string | null;
  slug?: string;
}

interface ProgressLastBook {
  book_id: string;
  title: string;
  slug: string;
  author: string;
  cover: string;
  current_page: number;
  total_pages: number;
}

interface FriendActivity {
  id: string;
  type: string;
  username: string;
  userName: string;
  /** Set by groupActivities when several people did the same thing. */
  groupCount?: number;
  userAvatar: string | null;
  action: string;
  bookId: string;
  bookTitle: string;
  bookSlug: string | null;
  bookCover: string | null;
  rating?: number;
  timestamp: string;
}

const crHref = (b: CurrentlyReadingBook) => bookHref({ id: b.bookId, slug: b.slug, title: b.title });
const firstWord = (s: string) => s.trim().split(/\s+/)[0] ?? s;

/**
 * Collapses several people acting on the same book into one story, so the
 * rail reads "Aditi and 2 others started Dune" instead of the same cover three
 * times. The newest row wins the timestamp and the link.
 */
function groupActivities(activities: FriendActivity[]): FriendActivity[] {
  const byBook = new Map<string, FriendActivity[]>();
  const order: string[] = [];
  for (const a of activities) {
    const key = `${a.bookId}|${a.action}`;
    if (!byBook.has(key)) {
      byBook.set(key, []);
      order.push(key);
    }
    byBook.get(key)!.push(a);
  }
  return order.map((key) => {
    const group = byBook.get(key)!;
    const first = group[0];
    if (group.length === 1) return first;
    const others = group.length - 1;
    return {
      ...first,
      userName: `${first.userName || first.username} and ${others} other${others === 1 ? "" : "s"}`,
      groupCount: group.length,
    };
  });
}

// ── Continue reading ──────────────────────────────────────────────────────────

function NowCardView({
  book,
  next,
  username,
  onLogged,
}: {
  book: CurrentlyReadingBook;
  /** A second book in progress, for the "Pick up" row. */
  next: CurrentlyReadingBook | null;
  username: string;
  onLogged: (bookId: string, page: number) => void;
}) {
  const [logging, setLogging] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const max = book.totalPages > 0 ? book.totalPages : Infinity;
  const clamp = (n: number) => Math.max(0, Math.min(max, Math.round(n)));
  const draftN = draft === "" ? book.currentPage : clamp(parseInt(draft, 10) || 0);
  const pct = book.totalPages > 0 ? Math.min(100, Math.round((book.currentPage / book.totalPages) * 100)) : null;
  const href = crHref(book);

  // Same endpoint and celebrations as the book page's progress row.
  const save = async () => {
    const prev = book.currentPage;
    const n = draftN;
    if (n === prev) return setLogging(false);
    setSaving(true);
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(username)}/reading-progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId: book.bookId, pagesRead: n }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json().catch(() => ({}))) as { isComplete?: boolean };
      onLogged(book.bookId, n);
      setLogging(false);
      if (data.isComplete) {
        track("book_finished", {}, book.bookId);
        toast.success(`Finished ${book.title}`, { action: { label: "Rate it", onClick: () => { window.location.href = href; } } });
      } else if (n > prev) {
        toast.success(`Logged ${n - prev} ${n - prev === 1 ? "page" : "pages"}`);
      } else {
        toast.success(`Now on page ${n}`);
      }
      if (n > prev) void celebrateStreakIfFirstLog(username);
    } catch {
      toast.error("Failed to update reading progress");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cw-now">
      <Link href={href} className="cw-now-cv">
        <Cover src={book.cover} title={book.title} author={book.author} sizes="150px" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-col gap-1">
          <span className="cw-label">Continue reading</span>
          <Link href={href} className="cw-h2 line-clamp-2 hover:underline hover:underline-offset-4">{book.title}</Link>
          {book.author && <span className="text-sm text-muted-foreground">{book.author}</span>}
        </div>
        {pct !== null && (
          <div className="flex flex-col gap-2">
            <div className="cw-bar !h-2"><i style={{ width: `${pct}%` }} /></div>
            <div className="flex justify-between text-sm">
              <span className="cw-num">p. {book.currentPage} of {book.totalPages}</span>
              <span className="cw-num text-muted-foreground">{pct}%</span>
            </div>
          </div>
        )}
        {logging ? (
          <form
            className="cw-fadeUp flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <button type="button" onClick={() => setDraft(String(clamp(draftN - 1)))} disabled={draftN <= 0} aria-label="One page back" className="cw-btn cw-btn-soft cw-btn-icon disabled:opacity-40">
              <Minus className="h-4 w-4" />
            </button>
            <label htmlFor="home-page" className="sr-only">Page you’re on</label>
            <input
              id="home-page"
              autoFocus
              inputMode="numeric"
              value={draft === "" ? String(book.currentPage) : draft}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
              onKeyDown={(e) => e.key === "Escape" && setLogging(false)}
              className="cw-num h-11 w-[110px] rounded-full bg-secondary text-center text-[15px] font-semibold focus:outline-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--foreground)]"
            />
            <button type="button" onClick={() => setDraft(String(clamp(draftN + 1)))} disabled={draftN >= max} aria-label="One page forward" className="cw-btn cw-btn-soft cw-btn-icon disabled:opacity-40">
              <Plus className="h-4 w-4" />
            </button>
            <button type="submit" disabled={saving || draftN === book.currentPage} className="cw-btn cw-btn-ink disabled:opacity-50">
              {saving && <Spinner />}
              Save page {draftN}
            </button>
            <button type="button" onClick={() => setLogging(false)} className="cw-btn">Cancel</button>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => { setDraft(""); setLogging(true); }} className="cw-btn cw-btn-ink">Log pages</button>
            <Link href={href} className="cw-btn cw-btn-line">Finished it</Link>
            <Link href={`${href}#your-rating`} className="cw-btn cw-btn-soft">Write a line</Link>
          </div>
        )}
        {next && (
          <div className="cw-mini-now">
            <Link href={crHref(next)} className="w-10 shrink-0">
              <Cover src={next.cover} title={next.title} sizes="40px" />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
              <b className="truncate text-sm font-semibold">{next.title}</b>
              <span className="truncate text-xs text-muted-foreground">
                {[
                  next.totalPages > 0 ? `p. ${next.currentPage} of ${next.totalPages}` : next.currentPage > 0 ? `p. ${next.currentPage}` : null,
                  next.updatedAt ? `last logged ${timeAgo(next.updatedAt)}` : null,
                ].filter(Boolean).join(" · ")}
              </span>
            </div>
            <Link href={crHref(next)} className="cw-link shrink-0">Pick up</Link>
          </div>
        )}
      </div>
    </div>
  );
}

/** Nothing in progress: the TBR nudge when there is a TBR, else a way to find a book. */
function NextBookPanel({ tbrPick, tbrCount, username }: { tbrPick: CurrentlyReadingBook | null; tbrCount: number; username: string }) {
  if (!tbrPick) {
    return (
      <div className="cw-now items-center">
        <span className="cw-empty-cv !w-[96px] shrink-0" aria-hidden />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <span className="cw-label">Nothing on the go</span>
          <h2 className="cw-h2">Find your next book</h2>
          <p className="text-sm text-muted-foreground">Mark a book as reading and the pages you log show up here.</p>
          <div><Link href="/search" className="cw-btn cw-btn-ink">Find a book</Link></div>
        </div>
      </div>
    );
  }
  const href = crHref(tbrPick);
  const nudge = () => track("tbr_nudge_clicked", { tbr_count: tbrCount }, tbrPick.bookId);
  return (
    <div className="cw-now">
      <Link href={href} onClick={nudge} className="cw-now-cv">
        <Cover src={tbrPick.cover} title={tbrPick.title} author={tbrPick.author} sizes="150px" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-col gap-1">
          <span className="cw-label">{tbrCount === 1 ? "1 book waiting on your TBR" : `${tbrCount} books waiting on your TBR`}</span>
          <Link href={href} onClick={nudge} className="cw-h2 line-clamp-2">Start with {tbrPick.title}?</Link>
          {tbrPick.author && <span className="text-sm text-muted-foreground">{tbrPick.author}</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={href} onClick={nudge} className="cw-btn cw-btn-ink">Open book</Link>
          <Link href={`/u/${username}?tab=Bookshelf`} className="cw-btn cw-btn-line">See your whole TBR</Link>
        </div>
      </div>
    </div>
  );
}

function NowSkeleton() {
  return (
    <div className="cw-now" aria-hidden>
      <span className="cw-now-cv"><span className="pb-cover cw-sk !shadow-none" /></span>
      <div className="flex flex-1 flex-col gap-4">
        <span className="cw-sk h-3 w-28 rounded" />
        <span className="cw-sk h-8 w-3/4 rounded-lg" />
        <span className="cw-sk h-4 w-1/3 rounded" />
        <span className="cw-sk mt-2 h-2 w-full rounded-full" />
        <span className="cw-sk h-11 w-72 max-w-full rounded-full" />
      </div>
    </div>
  );
}

// ── Streak ────────────────────────────────────────────────────────────────────

function StreakCard({ streak, weekBars, todayPages, todayBooks }: { streak: number; weekBars: number[]; todayPages: number; todayBooks: number }) {
  // weekBars is the last seven days, oldest first; a day is filled when the
  // reader logged reading on it.
  const days = weekBars.map((v, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { v, label: ["S", "M", "T", "W", "T", "F", "S"][d.getDay()], name: d.toLocaleDateString(undefined, { weekday: "long" }) };
  });
  return (
    <div className="cw-streakc">
      <div className="flex items-center justify-between">
        <b className="cw-h3">{streak > 0 ? `${streak}-day streak` : "No streak yet"}</b>
        <svg viewBox="0 0 24 24" aria-hidden className="h-7 w-7 fill-current text-ember" style={{ animation: streak > 0 ? "cw-flame 2.4s ease-in-out infinite" : undefined }}>
          <path d="M12 3c.6 3.2 4.8 5 4.8 9.8a4.8 4.8 0 1 1-9.6 0c0-2 .9-3.4 2-4.5.1 1.9.9 3 2 3.3C10.6 8.8 11 6 12 3Z" />
        </svg>
      </div>
      <div className="cw-week" role="list" aria-label="Reading logged in the last 7 days">
        {days.map((d, i) => (
          <span
            key={i}
            role="listitem"
            className={d.v > 0 ? "on" : i === 6 ? "today" : undefined}
            aria-label={`${i === 6 ? "Today" : d.name}: ${d.v > 0 ? "read" : "no reading logged"}`}
          >
            {d.label}
          </span>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        {todayPages > 0
          ? `${todayPages} ${todayPages === 1 ? "page" : "pages"} logged today${todayBooks > 1 ? ` across ${todayBooks} books` : ""}.`
          : "No pages logged today yet."}
      </p>
    </div>
  );
}

// ── People ────────────────────────────────────────────────────────────────────

function FriendCard({ a }: { a: FriendActivity }) {
  const who = a.groupCount && a.groupCount > 1 ? a.userName : a.userName || `@${a.username}`;
  const verb = a.action.replace(/\s*★+$/, "");
  return (
    <div className="cw-fcard cw-rise relative">
      <div className="flex items-center gap-2">
        <Link href={`/u/${a.username}`} className="relative z-10 flex min-w-0 items-center gap-2 hover:underline hover:underline-offset-2">
          <Avatar src={a.userAvatar} name={a.userName || a.username} className="cw-av-sm" />
          <span className="truncate text-sm"><b className="font-semibold">{who}</b></span>
        </Link>
        <span className="ml-auto shrink-0 text-xs text-muted-foreground">{timeAgo(a.timestamp)}</span>
      </div>
      <div className="flex items-start gap-4">
        <span className="w-[72px] shrink-0"><Cover src={a.bookCover} title={a.bookTitle} sizes="72px" /></span>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-xs text-muted-foreground">{verb}</span>
          <Link
            href={a.bookSlug ? `/b/${a.bookSlug}` : `/b/${a.bookId}`}
            className="line-clamp-3 text-sm font-semibold after:absolute after:inset-0 after:rounded-[22px] after:content-['']"
          >
            {a.bookTitle}
          </Link>
          {a.rating ? <span className="text-ink-2"><Stars value={a.rating} /></span> : null}
        </div>
      </div>
    </div>
  );
}

function nowHref(c: NowCard): string | null {
  if (c.book) return `/b/${c.book.slug || c.book.id}`;
  if (c.listId && c.username) return `/u/${c.username}/lists/${c.listId}`;
  if (c.kind === "thought_hot" && c.username) return `/u/${c.username}?tab=Diary`;
  if (c.username) return `/u/${c.username}`;
  return null;
}

/** A "Right now on Paperboxd" event (server-authored headline) as a friends-style card. */
export function NowEventCard({ c, className }: { c: NowCard; className?: string }) {
  const href = nowHref(c);
  const body = (
    <>
      <p className="text-sm font-medium leading-snug">{c.headline}</p>
      <div className="flex items-start gap-4">
        {c.book && <span className="w-[72px] shrink-0"><Cover src={c.book.cover} title={c.book.title} sizes="72px" /></span>}
        <div className="flex min-w-0 flex-col gap-1">
          {c.book && <b className="line-clamp-2 text-sm font-semibold">{c.book.title}</b>}
          {c.book?.author && <span className="truncate text-xs text-muted-foreground">{c.book.author}</span>}
          {c.excerpt && <p className="mt-1 line-clamp-4 text-sm text-ink-2">“{c.excerpt}”</p>}
        </div>
      </div>
    </>
  );
  return href ? (
    <Link href={href} className={cn("cw-fcard", className)}>{body}</Link>
  ) : (
    <div className={cn("cw-fcard", className)}>{body}</div>
  );
}

function SectionHead({ label, title, action }: { label: string; title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-5">
      <div className="flex flex-col gap-1">
        <p className="cw-label">{label}</p>
        <h2 className="cw-h2">{title}</h2>
      </div>
      {action}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="cw-wrap pt-10 pb-24" aria-busy="true" aria-label="Loading home">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-3">
          <span className="cw-sk h-12 w-[min(520px,80vw)] rounded-lg" />
          <span className="cw-sk h-5 w-[min(420px,70vw)] rounded" />
        </div>
        <span className="cw-sk hidden h-[54px] w-40 rounded-full sm:block" />
      </div>
      <div className="cw-top">
        <NowSkeleton />
        <div className="flex flex-col gap-4">
          <span className="cw-sk h-[220px] rounded-[28px]" />
          <span className="cw-sk h-[150px] rounded-[28px]" />
        </div>
      </div>
      {[0, 1].map((s) => (
        <div key={s} className="cw-sec-sm !pb-0">
          <span className="cw-sk mb-3 block h-3 w-32 rounded" />
          <span className="cw-sk mb-6 block h-8 w-56 rounded-lg" />
          <div className="flex gap-6 overflow-hidden">
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i} className="cw-sk aspect-[2/3] w-[112px] shrink-0 rounded-[3px] md:w-[150px]" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

const CAROUSEL_TYPES = ["continue-reading", "friends", "recommended", "favorites"] as const;
const CACHE_KEY      = "home_carousel_data_v3";
const CACHE_TS_KEY   = "home_carousel_timestamp_v3";
const CACHE_TTL      = 5 * 60 * 1000;
const STATS_CACHE_KEY = "home_stats_cache_v1";

function readCarouselCache(): { data: Record<string, BookItem[]>; fresh: boolean } | null {
  if (typeof window === "undefined") return null;
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    const ts = localStorage.getItem(CACHE_TS_KEY);
    if (!cached || !ts) return null;
    const fresh = Date.now() - parseInt(ts) < CACHE_TTL;
    return { data: JSON.parse(cached), fresh };
  } catch { return null; }
}

function readStatsCache(): { stats: unknown; progress: unknown } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STATS_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function AuthenticatedHome() {
  const { user, isAuthenticated } = useAuth();
  // Seed from cache so tab-switching back doesn't show the skeleton
  const [carouselData, setCarouselData] = useState<Record<string, BookItem[]>>(
    () => readCarouselCache()?.data ?? {}
  );
  const [loading, setLoading] = useState(() => !readCarouselCache()?.fresh);
  const hasLoadedRef = useRef(false);

  // Stats from /api/home/stats + /api/home/progress
  const [currentlyReading, setCurrentlyReading] = useState<CurrentlyReadingBook[]>([]);
  const [lastLoggedBook, setLastLoggedBook] = useState<ProgressLastBook | null>(null);
  const [tbrCount, setTbrCount] = useState(0);
  const [tbrPick, setTbrPick] = useState<CurrentlyReadingBook | null>(null);
  const [todayPages, setTodayPages] = useState(0);
  const [sessions, setSessions] = useState(0);
  const [weekBars, setWeekBars] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  const [progressLoading, setProgressLoading] = useState(true);
  // Pages logged from this page, ahead of the stats refetch.
  const [loggedPages, setLoggedPages] = useState<Record<string, number>>({});
  const [streak, setStreak] = useState(0);
  const [showDaily, setShowDaily] = useState(false);
  const [hour, setHour] = useState<number | null>(null);

  const lastFetchRef = useRef(0);
  const hiddenAtRef = useRef(0);

  const applyStats = React.useCallback((stats: unknown, progress: unknown) => {
    if (stats) {
      const s = stats as { currentlyReading?: CurrentlyReadingBook[]; shelfCounts?: { tbr?: number }; tbrPick?: CurrentlyReadingBook | null };
      setTbrCount(s.shelfCounts?.tbr ?? 0);
      setTbrPick(s.tbrPick ?? null);
      const cr: CurrentlyReadingBook[] = s.currentlyReading || [];
      cr.sort((a, b) => {
        const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        return tb - ta;
      });
      setCurrentlyReading(cr);
    }
    if (progress) {
      const p = progress as { todayPages?: number; todayBooks?: number; weekBars?: number[]; lastBook?: ProgressLastBook | null };
      setTodayPages(p.todayPages ?? 0);
      setSessions(p.todayBooks ?? 0);
      setWeekBars(p.weekBars ?? [0, 0, 0, 0, 0, 0, 0]);
      setLastLoggedBook(p.lastBook ?? null);
    }
  }, []);

  const fetchStats = React.useCallback(() => {
    if (!isAuthenticated) return;
    // Seed from cache immediately so panel isn't blank on rapid refreshes
    const cached = readStatsCache();
    if (cached) {
      applyStats(cached.stats, cached.progress);
      setProgressLoading(false);
    }
    // Dedupe: don't refetch if a fetch completed within the last 30s
    if (Date.now() - lastFetchRef.current < 30_000) return;
    lastFetchRef.current = Date.now();

    Promise.all([
      fetch("/api/home/stats").then((r) => r.ok ? r.json() : null),
      fetch("/api/home/progress").then((r) => r.ok ? r.json() : null),
    ]).then(([stats, progress]) => {
      if (stats || progress) {
        applyStats(stats, progress);
        try { localStorage.setItem(STATS_CACHE_KEY, JSON.stringify({ stats, progress })); } catch { /* ignore */ }
      }
      setProgressLoading(false);
    }).catch(() => { setProgressLoading(false); });
  }, [isAuthenticated, applyStats]);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  // Only refetch on tab-return if user was away for >60s (e.g. just logged pages elsewhere).
  // Short tab switches (code editor, Slack, etc.) are ignored.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === "visible") {
        const awayMs = Date.now() - hiddenAtRef.current;
        if (awayMs > 60_000) fetchStats();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [fetchStats]);

  // Greeting from the reader's own clock, not the feed's: a cached feed said
  // "Good evening" at 1 am. Read after mount (no hydration mismatch) and again
  // when the tab comes back, so a tab left open overnight catches up.
  useEffect(() => {
    const read = () => setHour(new Date().getHours());
    read();
    const onVisible = () => { if (document.visibilityState === "visible") read(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !user?.username) return;
    fetch(`/api/users/${encodeURIComponent(user.username)}/streak`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (typeof d?.streak === "number") setStreak(d.streak); })
      .catch(() => {/* the card says "No streak yet" */});
  }, [isAuthenticated, user?.username]);

  // Friends — real activity from followed users in the last 7 days
  const [friendActivities, setFriendActivities] = useState<FriendActivity[]>([]);
  const [friendsLoaded, setFriendsLoaded] = useState(false);
  const { feed } = useFeed(isAuthenticated);
  useEffect(() => {
    if (!isAuthenticated || !user?.username) return;
    const BOOK_TYPES = new Set(["added_book", "read", "finished_reading", "started_reading", "wants_to_read", "rated", "liked", "reviewed", "diary_entry", "created_thought"]);
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    fetch(`/api/users/${user.username}/activities/following?page=1&pageSize=40`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const acts = (d?.activities ?? []) as Array<Record<string, unknown>>;
        const filtered: FriendActivity[] = acts
          .filter((a) => BOOK_TYPES.has(a.type as string) && a.bookId && a.bookTitle)
          .filter((a) => {
            const t = new Date(a.timestamp as string).getTime();
            return !isNaN(t) && t >= weekAgo;
          })
          .map((a) => ({
            id: a._id as string,
            type: a.type as string,
            username: (a.username as string) || "",
            userName: (a.userName as string) || "",
            userAvatar: (a.userAvatar as string | null) ?? null,
            action: (a.action as string) || "",
            bookId: a.bookId as string,
            bookTitle: a.bookTitle as string,
            bookSlug: (a.bookSlug as string | null) ?? null,
            bookCover: (a.bookCover as string | null) ?? null,
            rating: typeof a.rating === "number" ? a.rating : undefined,
            timestamp: a.timestamp as string,
          }))
          .slice(0, 12);
        setFriendActivities(filtered);
        setFriendsLoaded(true);
      })
      .catch(() => { setFriendsLoaded(true); });
  }, [isAuthenticated, user?.username]);

  // Community snapshot: the trending shelf; "right now" cards and the public
  // activity rail stand in for friends when the follow graph is thin.
  const { community } = useCommunity(isAuthenticated);

  useEffect(() => {
    if (isAuthenticated) track("feed_viewed");
  }, [isAuthenticated]);

  // Fetch carousel data — stale-while-revalidate
  useEffect(() => {
    if (!isAuthenticated) { setLoading(false); return; }

    const cache = readCarouselCache();
    if (cache) {
      setCarouselData(cache.data);
      setLoading(false);
      hasLoadedRef.current = true;
      if (cache.fresh) return; // No refetch needed
      // Stale: refetch in background, but DON'T toggle loading (data already showing)
    }

    const load = async () => {
      if (!cache) setLoading(true);
      const stale = cache?.data ?? {};
      const data: Record<string, BookItem[]> = { ...stale };
      let anyFetched = false;
      await Promise.all(
        CAROUSEL_TYPES.map(async (type) => {
          try {
            const res = await fetch(`/api/books/personalized?type=${type}&limit=20`);
            if (res.status === 429 || res.status === 503) return; // keep stale
            if (res.ok) {
              data[type] = ((await res.json()).books || []).map(mapBook).filter(Boolean);
              anyFetched = true;
            }
          } catch { /* keep stale */ }
        }),
      );
      setCarouselData(data);
      if (anyFetched && typeof window !== "undefined") {
        localStorage.setItem(CACHE_KEY, JSON.stringify(data));
        localStorage.setItem(CACHE_TS_KEY, Date.now().toString());
      }
      setLoading(false);
      hasLoadedRef.current = true;
    };
    load();
  }, [isAuthenticated]);

  if (loading && Object.keys(carouselData).length === 0) return <HomeSkeleton />;

  const username = user?.username || "";
  const firstName = (user?.name && firstWord(user.name)) || user?.username || "there";

  // Prefer the most recently logged book; fall back to most recently updated in progress
  const withLogged = (b: CurrentlyReadingBook): CurrentlyReadingBook =>
    loggedPages[b.bookId] !== undefined ? { ...b, currentPage: loggedPages[b.bookId] } : b;
  const currentBookRaw: CurrentlyReadingBook | null = lastLoggedBook
    ? {
        bookId: lastLoggedBook.book_id,
        slug: lastLoggedBook.slug,
        title: lastLoggedBook.title,
        cover: lastLoggedBook.cover,
        author: lastLoggedBook.author,
        currentPage: lastLoggedBook.current_page,
        totalPages: lastLoggedBook.total_pages,
        updatedAt: null,
      }
    : (currentlyReading[0] ?? null);
  const currentBook = currentBookRaw ? withLogged(currentBookRaw) : null;
  const nextRaw = currentBook ? currentlyReading.find((b) => b.bookId !== currentBook.bookId) : null;
  const nextBook = nextRaw ? withLogged(nextRaw) : null;

  // Go returns one recommendation pool — "recommended" is the full pool,
  // "friends"/"favorites" are subsets filtered by reason. Dedupe so each book
  // appears on at most one shelf. Priority: friends > favorites > recommended.
  const used = new Set<string>();
  const feedModules: FeedModule[] = (feed?.modules ?? []).filter((m) => m.books.length > 0);
  for (const m of feedModules) for (const b of m.books) used.add(b.id);
  const daily = feed?.daily ?? [];
  for (const a of daily) if (a.pick) used.add(a.pick.id);
  const dedupe = (list: BookItem[]) => {
    const out: BookItem[] = [];
    for (const b of list) {
      const key = b.id || b._id;
      if (!key || used.has(key)) continue;
      used.add(key);
      out.push(b);
    }
    return out;
  };
  const friendBooks = dedupe(carouselData["friends"] ?? []);
  const favBooks    = dedupe(carouselData["favorites"] ?? []);
  const recBooks    = dedupe(carouselData["recommended"] ?? []);

  // Picked for you: the first server module when there is one, else the
  // legacy personal pool. Eight books, each with its reason.
  const firstModule = feedModules[0];
  const forYou = firstModule
    ? { label: firstModule.title, books: firstModule.books.slice(0, 8).map(mapFeedBook).filter((b): b is BookItem => b !== null), twin: firstModule.twin }
    : recBooks.length > 0
      ? { label: "Worth your shelf", books: recBooks.slice(0, 8), twin: undefined }
      : null;

  // Trending keeps its real rank even when a cover is missing.
  const trending = community.trendingBooks
    .map((b, i) => ({ id: b.id, title: b.title, author: b.author, cover: b.cover, rank: i + 1, href: `/b/${b.slug || b.id}` }))
    .filter((b) => b.cover)
    .slice(0, 8);

  // Every shelf that left home, as an Explore chip (only the ones with books).
  const moved = [
    ...feedModules.slice(1).map((m) => ({ key: moduleShelfKey(m.kind), label: m.title })),
    ...SHELVES.filter((s) => {
      if (s.key === "rising") return mapCommunityBooks(community.rising).length >= 4;
      if (s.key === "tbr") return mapCommunityBooks(community.mostTbr).length >= 4;
      if (s.key === "gems") return mapCommunityBooks(community.hiddenGems).length >= 4;
      if (s.key === "friends") return friendBooks.length > 0;
      if (s.key === "worth") return recBooks.length > 0;
      if (s.key === "taste") return favBooks.length > 0;
      return s.key === "discover";
    }),
  ];

  // The lead line: only what the data says.
  const pagesLeft = currentBook && currentBook.totalPages > currentBook.currentPage ? currentBook.totalPages - currentBook.currentPage : 0;
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const friendFinished = friendActivities.find(
    (a) => (a.type === "finished_reading" || a.type === "read") && new Date(a.timestamp).getTime() >= dayAgo,
  );
  const lead = [
    currentBook && pagesLeft > 0 ? `${pagesLeft} ${pagesLeft === 1 ? "page" : "pages"} from finishing ${currentBook.title}.` : null,
    friendFinished ? `${firstWord(friendFinished.userName || friendFinished.username)} finished ${friendFinished.bookTitle}.` : null,
  ].filter(Boolean).join(" ") || "What are you reading?";

  const friendCards = groupActivities(friendActivities).slice(0, 4);
  const communityCards: FriendActivity[] = community.activity
    .filter((a) => a.username !== user?.username && a.bookId && a.bookTitle)
    .slice(0, 4)
    .map((a) => ({
      id: a._id,
      type: a.type,
      username: a.username || "",
      userName: a.userName || "",
      userAvatar: a.userAvatar,
      action: a.action,
      bookId: a.bookId as string,
      bookTitle: a.bookTitle as string,
      bookSlug: a.bookSlug,
      bookCover: a.bookCover,
      rating: a.rating,
      timestamp: a.timestamp,
    }));

  return (
    <div className="cw-wrap pt-10 pb-24">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="cw-h1">{greetingFor(hour, firstName)}</h1>
          <p className="cw-lead">{lead}</p>
        </div>
        <SurpriseMe />
      </div>

      <section className="cw-top">
        {progressLoading ? (
          <NowSkeleton />
        ) : currentBook ? (
          <NowCardView
            book={currentBook}
            next={nextBook}
            username={username}
            onLogged={(bookId, page) => {
              setLoggedPages((m) => ({ ...m, [bookId]: page }));
              lastFetchRef.current = 0;
              fetchStats();
            }}
          />
        ) : (
          <NextBookPanel tbrPick={tbrPick} tbrCount={tbrCount} username={username} />
        )}
        <div className="flex flex-col gap-4">
          {daily.length > 0 && <DailyCard atoms={daily} expanded={showDaily} onMore={() => setShowDaily((v) => !v)} />}
          <StreakCard streak={streak} weekBars={weekBars} todayPages={todayPages} todayBooks={sessions} />
        </div>
      </section>

      {showDaily && daily.length > 0 && <DailySection atoms={daily} className="!mt-12" />}

      {friendCards.length > 0 ? (
        <section className="cw-sec-sm !pb-2">
          <SectionHead label="Your friends" title="Reading right now" />
          <div className="cw-friends">{friendCards.map((a) => <FriendCard key={a.id} a={a} />)}</div>
        </section>
      ) : community.now.length > 0 ? (
        <section className="cw-sec-sm !pb-2">
          <SectionHead label="Right now on Paperboxd" title="What’s happening" />
          <div className="cw-friends">{community.now.slice(0, 4).map((c, i) => <NowEventCard key={`${c.kind}-${i}`} c={c} className="cw-rise" />)}</div>
        </section>
      ) : friendsLoaded && communityCards.length > 0 ? (
        <section className="cw-sec-sm !pb-2">
          <SectionHead label="Around Paperboxd · this week" title="What readers are into" />
          <div className="cw-friends">{communityCards.map((a) => <FriendCard key={a.id} a={a} />)}</div>
        </section>
      ) : null}

      {friendsLoaded && friendActivities.length < 3 && (
        <SuggestedReaders enabled={isAuthenticated} className="cw-sec-sm !pb-2" />
      )}

      {forYou && forYou.books.length > 0 && (
        <BookCarousel
          className="cw-sec-sm !pb-0"
          title="Picked for you"
          subtitle={forYou.label}
          reasonAsCaption
          books={forYou.books.map((b) => ({ id: b.id, title: b.title, author: b.authors[0] ?? "", cover: b.cover, reason: b.label, reasonType: b.reasonType }))}
          actions={
            <span className="flex flex-wrap items-center gap-4">
              {/* Taste twin: their shelf is where the rest of "books they loved
                  that you haven't read" lives. */}
              {forYou.twin && (
                <Link href={`/u/${forYou.twin.username}?tab=Bookshelf`} className="cw-link">Steal their TBR</Link>
              )}
              <Link href="/recommendations" className="cw-link">Why these? <ArrowRight className="h-[15px] w-[15px]" aria-hidden /></Link>
            </span>
          }
        />
      )}

      {trending.length >= 4 && (
        <BookCarousel
          className="cw-sec-sm !pb-0"
          title="Trending this week"
          subtitle="Most shelved in the last 7 days"
          impressions={false}
          books={trending}
          actions={<Link href="/feed?shelf=trending" className="cw-link">Explore <ArrowRight className="h-[15px] w-[15px]" aria-hidden /></Link>}
        />
      )}

      <section className="cw-sec-sm">
        <div className="cw-panel flex flex-wrap items-center gap-4 px-6 py-[22px]">
          <div className="flex min-w-[220px] flex-1 flex-col">
            <b className="cw-h3">More shelves live in Explore</b>
            <span className="text-sm text-muted-foreground">Home keeps two. The other {moved.length} moved so this page stays calm.</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {moved.map((s) => (
              <Link key={s.key} href={`/feed?shelf=${encodeURIComponent(s.key)}`} className="cw-chip">{s.label}</Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
