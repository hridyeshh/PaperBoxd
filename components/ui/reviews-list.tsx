"use client";

import * as React from "react";
import Link from "next/link";
import { NotebookPen } from "lucide-react";
import { Avatar, Stars } from "@/components/ui/book/social-proof";

type Review = {
  user_id: string;
  username: string;
  avatar_url?: string | null;
  rating?: number | null;
  review?: string | null;
  reviewed_at?: string | null;
  edited?: boolean;
  /** Set for rows that came from a thought rather than a shelf review. */
  kind?: "review" | "thought";
  thought_id?: string;
};

type BookThought = {
  id: string;
  user_id: string;
  username: string;
  avatar_url?: string | null;
  content: string;
  rating?: number | null;
  created_at: string;
};

type ReviewsListProps = {
  bookId: string;
  currentUserId?: string | null;
  currentUsername?: string | null;
  /** Shows the "What did you think?" prompt; opens the writer (diary editor). */
  onWrite?: () => void;
  writeLabel?: string;
};

function ReviewSkeleton() {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3.5 border-b border-border py-[22px]">
      <span className="cw-sk h-11 w-11 rounded-full" />
      <div className="flex flex-col gap-2.5 pt-1">
        <span className="cw-sk h-3.5 w-32 rounded" />
        <span className="cw-sk h-3.5 w-full rounded" />
        <span className="cw-sk h-3.5 w-4/5 rounded" />
      </div>
    </div>
  );
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function ReviewsList({ bookId, currentUserId, currentUsername, onWrite, writeLabel }: ReviewsListProps) {
  const [reviews, setReviews] = React.useState<Review[]>([]);
  const [loading, setLoading] = React.useState(true);

  // A shelf review and a thought about the same book are the same act of
  // writing; the reader should not have to know which form produced which.
  // Both land here, newest first, deduped so one person's note does not appear
  // twice when they also left a review.
  React.useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch(`/api/books/${encodeURIComponent(bookId)}/reviews`)
        .then((res) => (res.ok ? res.json() : { reviews: [] }))
        .catch(() => ({ reviews: [] })),
      fetch(`/api/books/${encodeURIComponent(bookId)}/thoughts`)
        .then((res) => (res.ok ? res.json() : { thoughts: [] }))
        .catch(() => ({ thoughts: [] })),
    ])
      .then(([reviewData, thoughtData]: [{ reviews?: Review[] }, { thoughts?: BookThought[] }]) => {
        if (cancelled) return;
        const fromReviews: Review[] = (Array.isArray(reviewData.reviews) ? reviewData.reviews : [])
          .map((r) => ({ ...r, kind: "review" as const }));
        const seen = new Set(fromReviews.map((r) => r.user_id));
        const fromThoughts: Review[] = (Array.isArray(thoughtData.thoughts) ? thoughtData.thoughts : [])
          .filter((e) => e.content?.trim() && !seen.has(e.user_id))
          .map((e) => ({
            user_id: e.user_id,
            thought_id: e.id,
            username: e.username,
            avatar_url: e.avatar_url,
            rating: e.rating,
            review: e.content,
            reviewed_at: e.created_at,
            kind: "thought" as const,
          }));
        const merged = [...fromReviews, ...fromThoughts].sort((a, b) => {
          const at = a.reviewed_at ? new Date(a.reviewed_at).getTime() : 0;
          const bt = b.reviewed_at ? new Date(b.reviewed_at).getTime() : 0;
          return bt - at;
        });
        setReviews(merged);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [bookId]);

  return (
    <section className="flex flex-col">
      <h2 className="cw-h2">
        Reader thoughts
        {!loading && reviews.length > 0 && (
          <span className="cw-num ml-2 align-middle text-[18px] font-normal text-muted-foreground">{reviews.length}</span>
        )}
      </h2>

      {onWrite && (
        <button type="button" onClick={onWrite} className="cw-proof mt-[18px] w-full text-left transition-shadow hover:shadow-[0_0_0_1px_var(--input)]">
          <span className="cw-av bg-secondary text-foreground"><NotebookPen className="h-4 w-4" /></span>
          <span className="text-[13.5px] text-muted-foreground">{writeLabel ?? "What did you think? A line is enough."}</span>
        </button>
      )}

      {loading ? (
        <>
          <ReviewSkeleton />
          <ReviewSkeleton />
        </>
      ) : reviews.length === 0 ? (
        <p className="py-6 text-[15px] text-muted-foreground">
          Nobody has written about this one yet. Rate it or write a thought, and it shows up here.
        </p>
      ) : (
        reviews.map((r) => {
          const isMe = r.user_id === currentUserId || r.username === currentUsername;
          const profile = `/u/${encodeURIComponent(r.username)}`;
          return (
            <article key={r.thought_id ?? r.user_id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3.5 border-b border-border py-[22px]">
              <Link href={profile} aria-label={`${r.username}'s profile`} className="rounded-full">
                <Avatar src={r.avatar_url} name={r.username} className="cw-av-md" />
              </Link>
              <div className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Link href={profile} className="font-semibold hover:underline underline-offset-2">{r.username}</Link>
                  {isMe && <span className="cw-pill !h-6">You</span>}
                  {r.rating != null && r.rating > 0 && <Stars value={r.rating} />}
                  {r.reviewed_at && <span className="text-[13.5px] text-muted-foreground">{formatDate(r.reviewed_at)}</span>}
                  {r.edited && <span className="text-[13.5px] text-muted-foreground">· edited</span>}
                  {r.kind === "thought" && <span className="text-[13.5px] text-muted-foreground">· from their thoughts</span>}
                </div>
                {r.review && <p className="cw-body whitespace-pre-line">{r.review}</p>}
              </div>
            </article>
          );
        })
      )}
    </section>
  );
}
