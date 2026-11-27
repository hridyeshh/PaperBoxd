"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { differenceInCalendarDays, format, getDaysInMonth, isSameMonth } from "date-fns";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/primitives/dialog";
import { StarRating } from "@/components/ui/star-rating";
import { Cover } from "@/components/ui/shared/cover";
import { Avatar } from "@/components/ui/book/social-proof";
import type { BookSocialFriend } from "@/hooks/use-book-social";

export type FinishSimilarBook = { id: string; title: string; cover: string };

/**
 * The month strip (board "A diary entry", 2026-11-28): the finish day's month,
 * one tick a day, the days you were reading raised, the finish day last. A
 * start before this month raises the month from day 1; no start (or a start
 * after the finish) raises only the finish day. Mirrors FinishSpan.swift on
 * iOS, which scripts/selfcheck.sh checks.
 */
function finishSpan(start: Date | null, finish: Date) {
  const days = getDaysInMonth(finish), end = finish.getDate();
  const took = start ? differenceInCalendarDays(finish, start) : NaN;
  if (!start || !(took >= 0)) return { days, end, first: end, took: null };
  return { days, end, first: isSameMonth(start, finish) ? start.getDate() : 1, took: Math.max(1, took) };
}

/**
 * The finish moment: rate → note → who else loved it → what next. Finishing
 * a book is the most rewarding action in the product, so it gets a moment
 * that connects it to other readers instead of a toast.
 */
export function FinishDialog({
  open,
  onOpenChange,
  bookId,
  bookTitle,
  bookAuthor,
  bookCover,
  startedAt,
  pageCount,
  username,
  userId,
  canRate,
  friends,
  similar,
  onWriteNote,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookId: string;
  bookTitle: string;
  bookAuthor?: string;
  bookCover?: string;
  /** When your reading progress began (ISO), for the month strip. */
  startedAt?: string | null;
  pageCount?: number;
  username: string | null;
  userId?: string;
  canRate: boolean;
  friends: BookSocialFriend[];
  similar: FinishSimilarBook[];
  onWriteNote: () => void;
}) {
  const lovedBy = friends.filter((f) => f.status === "read" && (f.rating ?? 0) >= 4);
  const first = lovedBy[0];
  const others = lovedBy.length - 1;

  const finish = new Date();
  const start = startedAt ? new Date(startedAt) : null;
  const span = finishSpan(start, finish);
  // "3–28 Nov", with years when the book crossed one.
  const range = start && span.took != null
    ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", ...(start.getFullYear() !== finish.getFullYear() && { year: "numeric" }) })
        .formatRange(start < finish ? start : finish, finish)
    : null;
  const meta = [range, span.took != null ? `${span.took} ${span.took === 1 ? "day" : "days"}` : null, pageCount ? `${pageCount} pages` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-5 rounded-3xl p-7 sm:max-w-[460px]">
        <div className="cw-diary">
          <div aria-hidden>
            <Cover src={bookCover} title={bookTitle} author={bookAuthor} sizes="120px" />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className="cw-diary-day">{span.end}</span>
            <span className="cw-diary-mon">{format(finish, "MMM · EEEE")}</span>
            <span className="cw-diary-span" aria-hidden>
              {Array.from({ length: span.days }, (_, i) => {
                const d = i + 1;
                const kind = d === span.end ? "end" : d >= span.first && d < span.end ? "in" : undefined;
                return <i key={d} className={kind} style={kind ? ({ "--n": d - span.first } as CSSProperties) : undefined} />;
              })}
            </span>
            {meta && <span className="cw-diary-meta">{meta}</span>}
          </div>
        </div>

        <DialogHeader className="items-start gap-2 text-left sm:text-left">
          <DialogTitle className="cw-h2">You finished {bookTitle}.</DialogTitle>
          <DialogDescription className="text-[13.5px]">
            What did you think? Your followers will see that you finished it.
          </DialogDescription>
        </DialogHeader>

        <div className="flex justify-start">
          <StarRating bookId={bookId} username={username} currentUserId={userId} canRate={canRate} />
        </div>

        <button
          type="button"
          onClick={() => {
            onOpenChange(false);
            onWriteNote();
          }}
          className="cw-btn cw-btn-line w-full"
        >
          Add a note
        </button>

        {first && (
          <div className="cw-proof text-[13.5px]">
            <span className="cw-av-stack">
              {lovedBy.slice(0, 3).map((f) => (
                <Avatar key={f.userId} src={f.avatarUrl} name={f.name} className="cw-av-sm" />
              ))}
            </span>
            <span>
              <Link href={`/u/${first.username}`} className="font-semibold hover:underline">{first.name}</Link>
              {others > 0 ? ` and ${others} other${others === 1 ? "" : "s"} you follow` : ""} also loved this.
            </span>
          </div>
        )}

        {similar.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="cw-label">Readers like you also loved</span>
            <div className="flex gap-2">
              {similar.slice(0, 3).map((b) => (
                <Link key={b.id} href={`/b/${b.id}`} onClick={() => onOpenChange(false)} className="w-14" title={b.title}>
                  <Cover src={b.cover} title={b.title} sizes="56px" />
                </Link>
              ))}
            </div>
          </div>
        )}

        <button type="button" onClick={() => onOpenChange(false)} className="cw-btn cw-btn-ink cw-btn-lg w-full">
          Done
        </button>
      </DialogContent>
    </Dialog>
  );
}
