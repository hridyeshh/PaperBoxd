"use client";

import * as React from "react";
import { Star, MoreHorizontal, Pencil, Trash2, BookOpen } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/primitives/dialog";
import { Button } from "@/components/ui/primitives/button";
import { cn } from "@/lib/utils";

type StarRatingProps = {
  bookId: string;
  username: string | null;
  currentUserId?: string | null;
  readOnly?: boolean;
  /** False until the reader has logged MIN_PAGES_TO_RATE pages or finished the
   *  book. The backend enforces the same rule; this only keeps the UI honest. */
  canRate?: boolean;
  onRatingChange?: (rating: number | null, review: string | null) => void;
};

/** Kept in sync with MinPagesToRate in the Go backend. */
export const MIN_PAGES_TO_RATE = 20;

type ReviewEntry = {
  user_id: string;
  username: string;
  rating?: number | null;
  review?: string | null;
  edited?: boolean;
};

const MAX_REVIEW_CHARS = 500;

export function StarRating({
  bookId,
  username,
  currentUserId,
  readOnly = false,
  canRate = true,
  onRatingChange,
}: StarRatingProps) {
  const [rating, setRating] = React.useState<number | null>(null);
  const [review, setReview] = React.useState<string>("");
  const [edited, setEdited] = React.useState<boolean>(false);

  const [hovered, setHovered] = React.useState<number | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [gateOpen, setGateOpen] = React.useState(false);

  // Draft state for editor
  const [draftRating, setDraftRating] = React.useState<number | null>(null);
  const [draftReview, setDraftReview] = React.useState<string>("");

  const menuRef = React.useRef<HTMLDivElement>(null);

  // Self-fetch own rating + review + edited flag
  React.useEffect(() => {
    if (!username || !bookId) return;
    let cancelled = false;
    fetch(`/api/books/${encodeURIComponent(bookId)}/reviews`)
      .then((res) => res.ok ? res.json() : { reviews: [] })
      .then((data: { reviews?: ReviewEntry[] }) => {
        if (cancelled) return;
        const own = (data.reviews ?? []).find(
          (r) => r.username === username || r.user_id === currentUserId
        );
        if (own) {
          setRating(own.rating ?? null);
          setReview(own.review ?? "");
          setEdited(!!own.edited);
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [bookId, username, currentUserId]);

  // Close menu on outside click
  React.useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menuOpen]);

  const save = async (newRating: number | null, newReview: string) => {
    if (!username) return null;
    setSaving(true);
    try {
      const res = await fetch(`/api/books/${encodeURIComponent(bookId)}/rating`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-username": username },
        body: JSON.stringify({ rating: newRating ?? 0, review: newReview || null }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
        toast.error(err.message || err.error || "Couldn't save your rating");
        return null;
      }
      const data = (await res.json()) as { rating?: number | null; review?: string | null; edited?: boolean };
      setRating(newRating);
      setReview(newReview);
      setEdited(!!data.edited);
      onRatingChange?.(newRating, newReview || null);
      return data;
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (draftRating === null) return;
    await save(draftRating, draftReview);
    setEditing(false);
  };

  const handleEdit = () => {
    setMenuOpen(false);
    setDraftRating(rating);
    setDraftReview(review);
    setEditing(true);
  };

  const handleDelete = async () => {
    setMenuOpen(false);
    await save(null, "");
    setDraftRating(null);
    setDraftReview("");
    setEditing(false);
  };

  const handleCancel = () => {
    setEditing(false);
    setDraftRating(rating);
    setDraftReview(review);
  };

  const hasRating = rating !== null;
  // A reader who already rated keeps the edit/delete menu even if their logged
  // progress later drops below the threshold — the gate blocks new ratings, it
  // doesn't strand old ones.
  const canInteract = !readOnly && !!username;
  // Signed in but not far enough into the book: the stars stay tappable and
  // explain the rule, rather than sitting there dead.
  const gated = canInteract && !canRate && !hasRating;
  const displayed = hovered ?? draftRating ?? 0;

  const gateDialog = (
    <Dialog open={gateOpen} onOpenChange={setGateOpen}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <div className="flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4 mx-auto">
            <BookOpen className="w-8 h-8 text-primary" />
          </div>
          <DialogTitle className="text-center">Log a few pages first</DialogTitle>
          <DialogDescription className="text-center">
            Rating and reviewing open up once you&apos;re {MIN_PAGES_TO_RATE} pages in — or once
            you&apos;ve marked the book as finished.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={() => setGateOpen(false)} className="w-full sm:w-auto">
            Got it
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  // ── Read-only / logged out / no rating yet (no interaction) ──────────────
  if (!canInteract && !hasRating) {
    return (
      <div className="flex h-11 items-center gap-1">
        {[1, 2, 3, 4, 5].map((s) => (
          <Star key={s} className="h-6 w-6 fill-surface-3 text-surface-3" />
        ))}
      </div>
    );
  }

  // ── Signed in, not far enough in: tappable stars that explain the rule ────
  if (gated) {
    return (
      <>
        <div className="-ml-[7px] flex items-center">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setGateOpen(true)}
              className="grid h-11 w-11 place-items-center rounded-full transition-transform duration-200 hover:scale-110 active:scale-95"
              aria-label={`Rate ${star} star${star !== 1 ? "s" : ""}`}
            >
              <Star className="h-[30px] w-[30px] fill-surface-3 text-surface-3" />
            </button>
          ))}
        </div>
        {gateDialog}
      </>
    );
  }

  // ── Read-only with rating ────────────────────────────────────────────────
  if (!canInteract && hasRating) {
    return (
      <div className="space-y-2">
        <div className="flex h-11 items-center gap-0.5">
          {[1, 2, 3, 4, 5].map((s) => (
            <Star
              key={s}
              className={cn(
                "h-6 w-6",
                s <= (rating ?? 0) ? "fill-foreground text-foreground" : "fill-surface-3 text-surface-3"
              )}
            />
          ))}
        </div>
        {review && (
          <p className="text-[0.875rem] text-foreground/80 leading-relaxed whitespace-pre-wrap">
            {review}
          </p>
        )}
      </div>
    );
  }

  // ── Editing (interactive) ────────────────────────────────────────────────
  if (editing || !hasRating) {
    return (
      <div className="space-y-3">
        <div className="-ml-[7px] flex items-center">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setDraftRating(draftRating === star ? null : star)}
              onMouseEnter={() => setHovered(star)}
              onMouseLeave={() => setHovered(null)}
              className="grid h-11 w-11 place-items-center rounded-full transition-transform duration-200 hover:scale-110 active:scale-95"
              aria-label={`Rate ${star} star${star !== 1 ? "s" : ""}`}
            >
              <Star
                className={cn(
                  "h-[30px] w-[30px] transition-colors duration-200",
                  star <= displayed
                    ? "fill-foreground text-foreground"
                    : "fill-surface-3 text-surface-3"
                )}
              />
            </button>
          ))}
        </div>

        {draftRating !== null && (
          <div className="space-y-1">
            <textarea
              value={draftReview}
              onChange={(e) => setDraftReview(e.target.value.slice(0, MAX_REVIEW_CHARS))}
              placeholder="Write a short review… (optional)"
              rows={3}
              className={cn(
                "w-full resize-none rounded-xl bg-card px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--input)]",
                "text-[0.875rem] text-foreground placeholder:text-muted-foreground/50",
                "focus:outline-none focus:shadow-[inset_0_0_0_1.5px_var(--foreground)] transition-shadow"
              )}
            />
            <p className="text-right text-[0.6875rem] text-muted-foreground/50 tabular-nums">
              {draftReview.length}/{MAX_REVIEW_CHARS}
            </p>
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving || draftRating === null}
            className={cn(
              "flex-1 h-10 rounded-full text-[0.8125rem] font-medium transition-all",
              "bg-foreground text-background hover:opacity-90 active:scale-[0.98]",
              (saving || draftRating === null) && "opacity-40 cursor-not-allowed"
            )}
          >
            {saving ? "Saving…" : hasRating ? "Update" : "Submit"}
          </button>
          {hasRating && (
            <button
              type="button"
              onClick={handleCancel}
              disabled={saving}
              className="h-10 px-4 rounded-full text-[0.8125rem] font-medium shadow-[inset_0_0_0_1px_var(--input)] hover:shadow-[inset_0_0_0_1px_var(--foreground)] transition"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    );
  }

  // ── Saved snapshot with dropdown menu ────────────────────────────────────
  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center gap-2">
            <div className="flex h-11 items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={cn(
                    "h-6 w-6",
                    s <= (rating ?? 0) ? "fill-foreground text-foreground" : "fill-surface-3 text-surface-3"
                  )}
                />
              ))}
            </div>
            {edited && (
              <span className="text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground/70 font-medium">
                edited
              </span>
            )}
          </div>
          {review && (
            <p className="text-[0.875rem] text-foreground/80 leading-relaxed whitespace-pre-wrap">
              {review}
            </p>
          )}
        </div>

        {/* Dropdown trigger */}
        <div ref={menuRef} className="relative flex-shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition"
            aria-label="Rating options"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-full mt-1 z-50 min-w-[140px] rounded-lg border border-border bg-popover shadow-lg py-1 text-popover-foreground"
            >
              <button
                type="button"
                role="menuitem"
                onClick={handleEdit}
                className="w-full flex items-center gap-2 px-3 py-2 text-[0.8125rem] hover:bg-muted text-left transition"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={handleDelete}
                disabled={saving}
                className="w-full flex items-center gap-2 px-3 py-2 text-[0.8125rem] hover:bg-muted text-left text-red-500 transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
