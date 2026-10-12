"use client";

import Image from "next/image";
import Link from "next/link";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/primitives/dialog";
import { StarRating } from "@/components/ui/star-rating";
import type { BookSocialFriend } from "@/hooks/use-book-social";

export type FinishSimilarBook = { id: string; title: string; cover: string };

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
  username,
  userId,
  canRate,
  friends,
  similar,
  onWriteNote,
  serifClass,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookId: string;
  bookTitle: string;
  username: string | null;
  userId?: string;
  canRate: boolean;
  friends: BookSocialFriend[];
  similar: FinishSimilarBook[];
  onWriteNote: () => void;
  serifClass?: string;
}) {
  const lovedBy = friends.filter((f) => f.status === "read" && (f.rating ?? 0) >= 4);
  const first = lovedBy[0];
  const others = lovedBy.length - 1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="font-mono text-[10.5px] tracking-[0.22em] uppercase text-muted-foreground">Finished</div>
          <DialogTitle className={serifClass}>{bookTitle}</DialogTitle>
          <DialogDescription>What did you think? Your followers will see that you finished it.</DialogDescription>
        </DialogHeader>

        <StarRating bookId={bookId} username={username} currentUserId={userId} canRate={canRate} />

        <button
          type="button"
          onClick={() => {
            onOpenChange(false);
            onWriteNote();
          }}
          className="w-full rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted transition-colors"
        >
          Add a note
        </button>

        {first && (
          <div className="flex items-center gap-2.5 rounded-xl bg-muted/40 px-3.5 py-3 text-sm">
            <div className="flex -space-x-2">
              {lovedBy.slice(0, 3).map((f) =>
                f.avatarUrl ? (
                  <Image key={f.userId} src={f.avatarUrl} alt={f.name} width={24} height={24} className="rounded-full border-2 border-background object-cover w-6 h-6" unoptimized />
                ) : (
                  <div key={f.userId} className="w-6 h-6 rounded-full border-2 border-background bg-foreground/15 text-[10px] font-semibold flex items-center justify-center">
                    {f.name.charAt(0).toUpperCase()}
                  </div>
                ),
              )}
            </div>
            <span>
              <Link href={`/u/${first.username}`} className="font-semibold hover:underline">{first.name}</Link>
              {others > 0 ? ` and ${others} other${others === 1 ? "" : "s"} you follow` : ""} also loved this.
            </span>
          </div>
        )}

        {similar.length > 0 && (
          <div>
            <div className="font-mono text-[10px] tracking-[0.18em] uppercase text-muted-foreground mb-2">Readers like you also loved</div>
            <div className="grid grid-cols-3 gap-3">
              {similar.slice(0, 3).map((b) => (
                <Link key={b.id} href={`/b/${b.id}`} onClick={() => onOpenChange(false)} className="group flex flex-col gap-1.5">
                  <div className="relative aspect-[2/3] rounded-md overflow-hidden bg-muted">
                    {b.cover && <Image src={b.cover} alt={b.title} fill className="object-cover group-hover:scale-[1.02] transition-transform" unoptimized />}
                  </div>
                  <div className="text-xs leading-snug line-clamp-2">{b.title}</div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
