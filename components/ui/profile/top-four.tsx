"use client";

// Top 4: the four books a reader would hand to someone. They lead the profile.
// The owner gets empty slots that open search, and "Edit" for remove + drag to
// reorder; everyone else sees only the books that are there.

import * as React from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/primitives/dialog";
import { Cover } from "@/components/ui/shared/cover";
import { Spinner } from "@/components/ui/shared/spinner";
import type { ProfileBook } from "@/lib/mock/profileBooks";
import { cn } from "@/lib/utils";

type SearchResultBook = {
  id?: string;
  _id?: { toString(): string } | string;
  title?: string;
  authors?: string[];
  imageLinks?: { thumbnail?: string; smallThumbnail?: string };
  volumeInfo?: {
    title?: string;
    authors?: string[];
    imageLinks?: { thumbnail?: string; smallThumbnail?: string };
    id?: string;
    isbndbId?: string;
    openLibraryId?: string;
  };
  isbndbId?: string;
  openLibraryId?: string;
  googleBooksId?: string;
};

function FavoriteBookSearchDialog({
  open,
  onOpenChange,
  onBookSelect,
  currentBooks,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBookSelect: (book: SearchResultBook) => void;
  currentBooks: string[];
}) {
  const [query, setQuery] = React.useState("");
  const [bookResults, setBookResults] = React.useState<SearchResultBook[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);

  // Debounced search
  React.useEffect(() => {
    if (!query.trim() || !open) {
      setBookResults([]);
      return;
    }
    const timeoutId = setTimeout(async () => {
      setIsSearching(true);
      try {
        const response = await fetch(`/api/books/search?q=${encodeURIComponent(query)}&maxResults=10&forceFresh=true`);
        if (response.ok) {
          const data = await response.json();
          // Google Books format (data.items) or database format (data.books)
          const books: SearchResultBook[] = Array.isArray(data.books) ? data.books : Array.isArray(data.items) ? data.items : [];
          setBookResults(books.filter((b) => b && typeof b === "object" && (b.title || b.volumeInfo?.title)));
        } else {
          console.error("Search API error:", response.status, response.statusText);
          setBookResults([]);
        }
      } catch (error) {
        console.error("Search error:", error);
        setBookResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [query, open]);

  // Reset query when dialog closes
  React.useEffect(() => {
    if (!open) {
      setQuery("");
      setBookResults([]);
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] max-w-xl flex-col gap-0 overflow-hidden rounded-3xl p-0">
        <DialogHeader className="gap-1.5 px-6 pt-6 pb-4">
          <DialogTitle className="cw-h3">Add to your Top 4</DialogTitle>
          <DialogDescription>Search by title, author or ISBN. Four books at most.</DialogDescription>
        </DialogHeader>

        <div className="relative px-6">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, author, or ISBN…"
            className="h-12 w-full rounded-full bg-secondary px-5 pr-11 text-[15px] text-foreground outline-none transition-shadow placeholder:text-muted-foreground focus:bg-card focus:shadow-[inset_0_0_0_1.5px_var(--foreground)]"
            autoFocus
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-10 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <div className="mt-3 flex-1 overflow-y-auto px-3 pb-4">
          {isSearching ? (
            <div className="flex justify-center py-14 text-muted-foreground">
              <Spinner className="size-6" />
            </div>
          ) : query.trim() === "" ? (
            <p className="py-14 text-center text-[14px] text-muted-foreground">Start typing to find a book.</p>
          ) : bookResults.length === 0 ? (
            <p className="py-14 text-center text-[14px] text-muted-foreground">No books found. Try a different search.</p>
          ) : (
            <ul>
              {bookResults.map((book, index) => {
                const cover =
                  book.imageLinks?.thumbnail ||
                  book.imageLinks?.smallThumbnail ||
                  book.volumeInfo?.imageLinks?.thumbnail ||
                  book.volumeInfo?.imageLinks?.smallThumbnail ||
                  "";
                const title = book.title || book.volumeInfo?.title || "Unknown Title";
                const authors = book.authors || book.volumeInfo?.authors || [];
                const author = Array.isArray(authors) ? authors.join(", ") : authors || "Unknown Author";
                // API returns id at top level, or _id for database results.
                const bookId = book.id && book.id !== "" ? book.id : book._id?.toString() || book.volumeInfo?.id || `${title}-${index}`;
                const isAlreadyAdded =
                  bookId !== `${title}-${index}` &&
                  currentBooks.some((id) => id === String(bookId) || id === book._id?.toString());

                return (
                  <li key={book._id?.toString() || book.id || `${title}-${index}`}>
                    <button
                      type="button"
                      disabled={isAlreadyAdded}
                      onClick={() => {
                        if (isAlreadyAdded) return;
                        onBookSelect({
                          ...book,
                          id: book.id && book.id !== "" ? book.id : book._id?.toString() || `${title}-${index}`,
                          _id: book._id?.toString() || book._id,
                          volumeInfo: book.volumeInfo || { title: book.title, authors: book.authors, imageLinks: book.imageLinks },
                        });
                        onOpenChange(false);
                      }}
                      className="flex w-full items-center gap-4 rounded-2xl p-3 text-left transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                    >
                      <Cover src={cover} title={title} className="w-11 shrink-0" sizes="44px" />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-[14.5px] font-semibold">{title}</span>
                        <span className="block truncate text-[13px] text-muted-foreground">{author}</span>
                        {isAlreadyAdded && <span className="cw-label mt-1 block">In your Top 4</span>}
                      </span>
                      {!isAlreadyAdded && <Plus className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const isPostgresUUID = (s: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
const isGoogleBooksId = (s: string) =>
  !isPostgresUUID(s) &&
  !/^[0-9a-f]{24}$/i.test(s) &&
  !/^(\d{10}|\d{13})$/.test(s) &&
  !s.startsWith("OL") &&
  !s.startsWith("/works/") &&
  /^[A-Za-z0-9_-]{6,20}$/.test(s);

export function TopFour({
  books,
  username,
  canEdit,
  onUpdate,
}: {
  books: ProfileBook[];
  username: string;
  canEdit: boolean;
  onUpdate: () => void | Promise<void>;
}) {
  const [editing, setEditing] = React.useState(false);
  const [isRemoving, setIsRemoving] = React.useState<string | null>(null);
  const [isAdding, setIsAdding] = React.useState(false);
  const [isSearchOpen, setIsSearchOpen] = React.useState(false);
  const [draggedBookId, setDraggedBookId] = React.useState<string | null>(null);
  const [dragOverIndex, setDragOverIndex] = React.useState<number | null>(null);
  const [localBooks, setLocalBooks] = React.useState<ProfileBook[]>(books);

  React.useEffect(() => {
    setLocalBooks(books);
  }, [books]);

  // Nothing left to edit once the last book is removed.
  React.useEffect(() => {
    if (localBooks.length === 0) setEditing(false);
  }, [localBooks.length]);

  const refresh = async () => {
    try {
      await onUpdate();
    } catch (e) {
      console.error("Failed to refresh Top 4:", e);
    }
  };

  const handleAddBook = async (book: SearchResultBook) => {
    if (books.length >= 4) {
      toast.error("Your Top 4 is full. Remove a book first.");
      return;
    }
    const vi = book.volumeInfo || {};
    const mongoDbId = book._id?.toString();
    const searchApiId = book.id;
    let isbndbId = book.isbndbId || vi.isbndbId;
    let googleBooksId = book.googleBooksId;
    if (!isbndbId && searchApiId && /^(\d{10}|\d{13})$/.test(searchApiId)) isbndbId = searchApiId;
    if (!googleBooksId && searchApiId && isGoogleBooksId(searchApiId)) googleBooksId = searchApiId;
    const openLibraryId =
      book.openLibraryId || vi.openLibraryId ||
      (searchApiId && (searchApiId.startsWith("OL") || searchApiId.startsWith("/works/")) ? searchApiId : undefined);
    const postgresUUID = searchApiId && isPostgresUUID(searchApiId) ? searchApiId : undefined;
    const bookId = mongoDbId && /^[0-9a-fA-F]{24}$/.test(mongoDbId) ? mongoDbId : postgresUUID;

    if (!bookId && !isbndbId && !openLibraryId && !googleBooksId) {
      toast.error("That book is missing the details we need to add it.");
      return;
    }

    setIsAdding(true);
    setIsSearchOpen(false);
    try {
      const response = await fetch(`/api/users/${encodeURIComponent(username)}/books`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "favorite",
          ...(bookId && { bookId }),
          ...(isbndbId && { isbndbId }),
          ...(googleBooksId && { googleBooksId }),
          volumeInfo: vi || { title: book.title, authors: book.authors, imageLinks: book.imageLinks },
        }),
      });
      if (response.ok) {
        await refresh();
      } else {
        const error = await response.json().catch(() => ({}));
        console.error("[TopFour] add failed:", error);
        toast.error(error.error || error.details || "Couldn’t add that book");
      }
    } catch (error) {
      console.error("Add error:", error);
      toast.error(error instanceof Error ? error.message : "Couldn’t add that book");
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemoveBook = async (bookId: string) => {
    if (isRemoving) return;
    const book = books.find((b) => b.id === bookId);
    if (!book) return;
    // Optimistic; reverted on failure.
    setLocalBooks((prev) => prev.filter((b) => b.id !== bookId));
    setIsRemoving(bookId);
    try {
      const response = await fetch(`/api/users/${encodeURIComponent(username)}/books`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "favorite", bookId, isbndbId: book.isbndbId, openLibraryId: book.openLibraryId }),
      });
      if (response.ok) {
        await refresh();
      } else {
        setLocalBooks(books);
        toast.error("Couldn’t remove that book");
      }
    } catch (error) {
      setLocalBooks(books);
      console.error("Remove error:", error);
      toast.error("Couldn’t remove that book");
    } finally {
      setIsRemoving(null);
    }
  };

  // Drag to reorder (edit mode only)
  const handleDragStart = (e: React.DragEvent, bookId: string) => {
    setDraggedBookId(bookId);
    e.dataTransfer.effectAllowed = "move";
    const target = e.currentTarget as HTMLElement;
    e.dataTransfer.setDragImage(target, target.offsetWidth / 2, target.offsetHeight / 2);
  };
  const handleDragOver = (e: React.DragEvent, index: number) => {
    if (!draggedBookId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverIndex(index);
  };
  const handleDragEnd = () => {
    setDraggedBookId(null);
    setDragOverIndex(null);
  };
  const handleDrop = async (e: React.DragEvent, dropIndex: number) => {
    if (!draggedBookId) return;
    e.preventDefault();
    const draggedIndex = localBooks.findIndex((b) => b.id === draggedBookId);
    handleDragEnd();
    if (draggedIndex === -1 || draggedIndex === dropIndex) return;

    const newBooks = [...localBooks];
    const [dragged] = newBooks.splice(draggedIndex, 1);
    newBooks.splice(dropIndex, 0, dragged);
    setLocalBooks(newBooks);
    try {
      const response = await fetch(`/api/users/${encodeURIComponent(username)}/books`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "favorite", bookIds: newBooks.map((b) => b.id) }),
      });
      if (!response.ok) {
        setLocalBooks(books);
        const error = await response.json().catch(() => ({}));
        toast.error(error.error || "Couldn’t reorder your Top 4");
      } else {
        await refresh();
      }
    } catch (error) {
      setLocalBooks(books);
      console.error("Reorder error:", error);
      toast.error("Couldn’t reorder your Top 4");
    }
  };

  // Owners get four slots (books + empty); everyone else only the books.
  const slots: (ProfileBook | null)[] = canEdit
    ? [...localBooks, ...Array<null>(Math.max(0, 4 - localBooks.length)).fill(null)].slice(0, 4)
    : localBooks.slice(0, 4);
  const spinnerIndex = isAdding ? slots.findIndex((s) => s === null) : -1;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col">
          <span className="cw-label">Top 4</span>
          <span className="text-[13.5px] text-muted-foreground">
            {localBooks.length === 0
              ? "The four books you would hand to someone. They lead your profile."
              : "Comfort stories and obsessions that always earn a re-read."}
          </span>
        </div>
        {canEdit && localBooks.length > 0 && (
          <button type="button" className="cw-link shrink-0" onClick={() => setEditing((v) => !v)} aria-pressed={editing}>
            {editing ? "Done" : "Edit"}
          </button>
        )}
      </div>

      <div className="grid grid-cols-4 gap-3 sm:gap-4">
        {slots.map((book, index) => {
          if (!book) {
            if (index === spinnerIndex) {
              return (
                <div key={`adding-${index}`} className="cw-empty-cv" aria-label="Adding book">
                  <Spinner className="size-5" />
                </div>
              );
            }
            return (
              <button
                key={`empty-${index}`}
                type="button"
                className={cn("cw-empty-cv", dragOverIndex === index && "text-foreground")}
                onClick={() => setIsSearchOpen(true)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDragLeave={() => setDragOverIndex(null)}
                onDrop={(e) => handleDrop(e, index)}
                aria-label="Add a book to your Top 4"
              >
                <Plus className="size-6" />
              </button>
            );
          }

          const isDragOver = dragOverIndex === index && draggedBookId !== book.id;
          const cover = <Cover src={book.cover} title={book.title} author={book.author} sizes="(max-width: 1000px) 25vw, 170px" />;
          return editing ? (
            <div
              key={book.id}
              draggable
              onDragStart={(e) => handleDragStart(e, book.id)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDragLeave={() => setDragOverIndex(null)}
              onDrop={(e) => handleDrop(e, index)}
              onDragEnd={handleDragEnd}
              className={cn(
                "relative cursor-move transition-[opacity,transform] duration-200",
                draggedBookId === book.id && "opacity-40",
                isDragOver && "scale-[1.04]",
              )}
            >
              {cover}
              <button
                type="button"
                onClick={() => handleRemoveBook(book.id)}
                disabled={isRemoving === book.id}
                aria-label={`Remove ${book.title} from your Top 4`}
                className="absolute -right-2 -top-2 z-10 grid size-7 place-items-center rounded-full bg-foreground text-background shadow-[0_0_0_3px_var(--background)] transition-transform active:scale-90 disabled:opacity-50"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ) : (
            <Link key={book.id} href={`/b/${book.id}`} className="block" title={book.title}>
              {cover}
            </Link>
          );
        })}
      </div>

      {canEdit && (
        <FavoriteBookSearchDialog
          open={isSearchOpen}
          onOpenChange={setIsSearchOpen}
          onBookSelect={handleAddBook}
          currentBooks={books.map((b) => b.id)}
        />
      )}
    </div>
  );
}

