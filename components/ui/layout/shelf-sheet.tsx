"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Cover } from "@/components/ui/shared/cover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/primitives/dialog";

// The reader's shelves, opened from the avatar menu in the top bar. These
// used to live in the 220px home sidebar; the sheet is the same one it opened.
// "Nothing here yet." was once the same line on all three. Each is a different
// thing to be missing, and each has the same fix: find a book.
export const SHELVES = [
  { label: "Finished", title: "Finished books", type: "bookshelf", empty: "No finished books yet.", action: "Find a book" },
  { label: "Liked", title: "Liked books", type: "liked", empty: "No books you've loved yet.", action: "Find one to love" },
  { label: "Procrastination wall", title: "Want to read", type: "tbr", empty: "Nothing saved to read yet.", action: "Save a book" },
] as const;

export type Shelf = (typeof SHELVES)[number];

type ShelfBook = {
  id?: string;
  bookId?: string;
  title?: string;
  cover?: string;
  author?: string;
  authors?: string[];
};

export function ShelfSheet({
  shelf,
  username,
  onClose,
}: {
  shelf: Shelf;
  username: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [books, setBooks] = React.useState<ShelfBook[]>([]);
  const [loading, setLoading] = React.useState(true);
  const fetchUrl = `/api/users/${encodeURIComponent(username)}/books?type=${shelf.type}&limit=50`;

  React.useEffect(() => {
    setLoading(true);
    fetch(fetchUrl)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => setBooks(json?.books || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [fetchUrl]);

  function open(b: ShelfBook) {
    const id = b.bookId || b.id;
    if (id) router.push(`/b/${id}`);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border shrink-0">
          <DialogTitle className="text-xl font-semibold tracking-[-0.02em]">{shelf.title}</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {loading ? (
            <div className="grid grid-cols-3 gap-x-6 gap-y-7">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex flex-col gap-2 animate-pulse">
                  <div className="w-full aspect-[2/3] rounded-[3px] bg-muted" />
                  <div className="h-3.5 w-4/5 rounded bg-muted" />
                  <div className="h-3 w-3/5 rounded bg-muted/60" />
                </div>
              ))}
            </div>
          ) : books.length === 0 ? (
            <div className="py-16 text-center">
              <div className="text-base text-muted-foreground">{shelf.empty}</div>
              <button
                type="button"
                onClick={() => { onClose(); router.push("/search"); }}
                className="mt-5 inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground"
              >
                {shelf.action}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-x-6 gap-y-7">
              {books.map((b, i) => {
                const title = b.title || "Unknown title";
                const author = b.author || b.authors?.[0] || "";
                return (
                  <button
                    key={b.bookId || b.id || i}
                    type="button"
                    onClick={() => open(b)}
                    className="flex flex-col text-left rounded-[3px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Cover src={b.cover} title={title} author={author} sizes="(max-width: 768px) 30vw, 180px" />
                    <span className="mt-[11px] min-w-0">
                      <span className="block truncate text-sm font-semibold tracking-[-0.012em]">{title}</span>
                      <span className="block truncate text-[13px] text-muted-foreground">{author}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
