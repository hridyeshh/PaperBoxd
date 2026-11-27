"use client";

// The profile's cover-grid tabs: Finished (grouped by year), Wall (TBR) and
// Liked. Each one shows only what the shelf holds; empty shelves say so.

import * as React from "react";
import Link from "next/link";
import { Cover } from "@/components/ui/shared/cover";
import { EmptyState } from "@/components/ui/shared/empty-state";
import type { BookshelfBook, LikedBook, TbrBook } from "@/lib/mock/profileBooks";

const PAGE = 24;

/** "Show more" for a long grid: reveals the next PAGE items. */
function ShowMore({ hidden, onClick }: { hidden: number; onClick: () => void }) {
  if (hidden <= 0) return null;
  return (
    <button type="button" className="cw-btn cw-btn-line mt-8" onClick={onClick}>
      Show more · <span className="cw-num">{hidden}</span>
    </button>
  );
}

const stars = (n: number) => "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n);

// ── Finished ──────────────────────────────────────────────────────────────────

export function FinishedSection({
  books,
  total,
  isOwnProfile,
}: {
  /** Newest finish first; the profile route caps this at 100. */
  books: BookshelfBook[];
  /** Go's count of the whole shelf. */
  total: number;
  isOwnProfile: boolean;
}) {
  const [yearsShown, setYearsShown] = React.useState(1);

  const years = React.useMemo(() => {
    const byYear = new Map<string, BookshelfBook[]>();
    for (const b of books) {
      const d = b.finishedOn ? new Date(b.finishedOn) : null;
      const key = d && !isNaN(d.getTime()) ? String(d.getFullYear()) : "Undated";
      const list = byYear.get(key) ?? [];
      list.push(b);
      byYear.set(key, list);
    }
    return [...byYear.entries()];
  }, [books]);

  if (books.length === 0) {
    return (
      <EmptyState
        className="mt-8"
        title={isOwnProfile ? "Nothing finished yet" : "No books yet"}
        description={isOwnProfile ? "Books you mark as read land here, grouped by the year you finished them." : "Books marked as read will appear here."}
        actionLabel={isOwnProfile ? "Find a book" : undefined}
        actionHref={isOwnProfile ? "/search" : undefined}
      />
    );
  }

  const next = years[yearsShown];
  return (
    <div className="cw-fadeUp">
      {years.slice(0, yearsShown).map(([year, list]) => (
        <section key={year} className="mt-9">
          <h2 className="cw-h2 mb-[18px]">
            {year} <span className="cw-num text-[18px] font-normal text-muted-foreground">{list.length} {list.length === 1 ? "book" : "books"}</span>
          </h2>
          <div className="cw-grid-covers">
            {list.map((book) => (
              <div key={book.id} className="min-w-0">
                <Link href={`/b/${book.id}`} className="block" title={book.title}>
                  <Cover src={book.cover} title={book.title} author={book.author} sizes="(max-width: 720px) 30vw, 160px" />
                </Link>
                {book.rating ? <div className="cw-mini-stars" aria-label={`${book.rating} out of 5 stars`}>{stars(book.rating)}</div> : null}
              </div>
            ))}
          </div>
        </section>
      ))}
      {next ? (
        <button type="button" className="cw-btn cw-btn-line mt-8" onClick={() => setYearsShown((n) => n + 1)}>
          Show {next[0]} · <span className="cw-num">{next[1].length}</span> {next[1].length === 1 ? "book" : "books"}
        </button>
      ) : total > books.length ? (
        <p className="mt-8 text-[13.5px] text-muted-foreground">
          Showing the latest {books.length} of {total.toLocaleString()} finished books.
        </p>
      ) : null}
    </div>
  );
}

// ── Wall (to be read) ─────────────────────────────────────────────────────────

export type WallBook = TbrBook & {
  bookId?: string;
  isbndbId?: string;
  openLibraryId?: string;
  /** ISO date it went on the wall, when the API sent one. */
  addedAt?: string;
  pagesRead?: number;
  totalPages?: number;
};

const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
const validDate = (iso?: string) => !!iso && !isNaN(new Date(iso).getTime());
const dayCount = (n: number) => (n === 0 ? "today" : n === 1 ? "1 day" : `${n.toLocaleString()} days`);

export function WallSection({
  books,
  username,
  isOwnProfile,
}: {
  books: WallBook[];
  username: string;
  isOwnProfile: boolean;
}) {
  const [limit, setLimit] = React.useState(PAGE);
  const [oldestFirst, setOldestFirst] = React.useState(true);
  const dated = books.some((b) => validDate(b.addedAt));

  const sorted = React.useMemo(() => {
    if (!dated || !oldestFirst) return books;
    const t = (b: WallBook) => (validDate(b.addedAt) ? new Date(b.addedAt!).getTime() : Infinity);
    return [...books].sort((a, b) => t(a) - t(b));
  }, [books, dated, oldestFirst]);
  const visible = sorted.slice(0, limit);

  // Pages for started books that came without a page count (Go-sourced ones
  // already carry totalPages).
  const [pageCounts, setPageCounts] = React.useState<Record<string, number>>({});
  const missingKey = visible
    .filter((b) => (b.pagesRead ?? 0) > 0 && !b.totalPages && pageCounts[b.id] === undefined)
    .map((b) => b.id)
    .join(",");
  React.useEffect(() => {
    if (!username || !missingKey) return;
    let cancelled = false;
    (async () => {
      const found: Record<string, number> = {};
      for (const b of visible.filter((x) => missingKey.split(",").includes(x.id))) {
        const idToTry = b.isbndbId || b.openLibraryId || b.id;
        try {
          const res = await fetch(`/api/books/${encodeURIComponent(idToTry)}`);
          found[b.id] = res.ok ? (await res.json()).volumeInfo?.pageCount || 0 : 0;
        } catch {
          found[b.id] = 0; // non-critical
        }
      }
      if (!cancelled) setPageCounts((prev) => ({ ...prev, ...found }));
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username, missingKey]);

  if (books.length === 0) {
    return (
      <EmptyState
        className="mt-8"
        title={isOwnProfile ? "Save books you want to read" : "Nothing here yet"}
        description={
          isOwnProfile
            ? "Anything you start or add to your TBR lands here, with the pages you’ve logged."
            : "This reader hasn’t started or saved anything yet."
        }
        actionLabel={isOwnProfile ? "Browse books" : undefined}
        actionHref={isOwnProfile ? "/search" : undefined}
      />
    );
  }

  const oldest = books.reduce<number | null>((max, b) => {
    if (!validDate(b.addedAt)) return max;
    const d = daysSince(b.addedAt!);
    return max === null || d > max ? d : max;
  }, null);

  return (
    <div className="cw-fadeUp">
      <div className="mt-8 mb-[18px] flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="cw-h2">The procrastination wall</h2>
          <span className="text-[13.5px] text-muted-foreground">
            {oldest !== null && oldest > 0
              ? `Waiting to be read. The oldest has been here ${dayCount(oldest)}.`
              : "All the books waiting to be read."}
          </span>
        </div>
        {dated && (
          <button type="button" className="cw-chip" aria-pressed={oldestFirst} onClick={() => setOldestFirst((v) => !v)}>
            Oldest first
          </button>
        )}
      </div>
      <div className="cw-grid-covers">
        {visible.map((book) => {
          const pagesRead = book.pagesRead ?? 0;
          const totalPages = book.totalPages || pageCounts[book.id] || 0;
          const cap =
            pagesRead > 0
              ? `p. ${pagesRead.toLocaleString()}${totalPages ? ` of ${totalPages.toLocaleString()}` : ""}`
              : validDate(book.addedAt)
              ? `On the wall ${dayCount(daysSince(book.addedAt!))}`
              : book.addedOn;
          return (
            <div key={book.id} className="min-w-0">
              <Link href={`/b/${book.id}`} className="block" title={book.title}>
                <Cover src={book.cover} title={book.title} author={book.author} sizes="(max-width: 720px) 30vw, 160px" />
              </Link>
              {pagesRead > 0 && totalPages > 0 && (
                <div className="cw-bar mt-2.5 !h-1">
                  <i style={{ width: `${Math.min(100, Math.round((pagesRead / totalPages) * 100))}%` }} />
                </div>
              )}
              <div className="cw-cap !mt-2">
                <span className="cw-num !text-[12px]">{cap}</span>
              </div>
            </div>
          );
        })}
      </div>
      <ShowMore hidden={sorted.length - visible.length} onClick={() => setLimit((n) => n + PAGE)} />
    </div>
  );
}

// ── Liked ─────────────────────────────────────────────────────────────────────

export function LikedSection({ books, isOwnProfile }: { books: LikedBook[]; isOwnProfile: boolean }) {
  const [limit, setLimit] = React.useState(PAGE);

  if (books.length === 0) {
    return (
      <EmptyState
        className="mt-8"
        title="No liked books yet"
        description={isOwnProfile ? "Books you like will appear here." : "Books this reader likes will appear here."}
      />
    );
  }

  const visible = books.slice(0, limit);
  return (
    <div className="cw-fadeUp mt-8">
      <div className="cw-grid-covers">
        {visible.map((book) => (
          <div key={book.id} className="min-w-0">
            <Link href={`/b/${book.id}`} className="block" title={book.title}>
              <Cover src={book.cover} title={book.title} author={book.author} sizes="(max-width: 720px) 30vw, 160px" />
            </Link>
            {book.reason && (
              <div className="cw-cap">
                <span>{book.reason}</span>
              </div>
            )}
          </div>
        ))}
      </div>
      <ShowMore hidden={books.length - visible.length} onClick={() => setLimit((n) => n + PAGE)} />
    </div>
  );
}
