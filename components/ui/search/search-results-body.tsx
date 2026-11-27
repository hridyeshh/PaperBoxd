"use client";

import * as React from "react";
import BookLoader from "@/components/ui/features/book-loader";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/primitives/command";
import { BookOpen, SearchIcon, Sparkles } from "lucide-react";
import { cn, DEFAULT_AVATAR } from "@/lib/utils";
import { createBookSlug } from "@/lib/utils/book-slug";
import {
  type BookSearchResult,
  type SearchType,
  type UserSearchResult,
  type VibeSearchItem,
  REFINE_CHIPS,
} from "@/components/ui/search/use-library-search";

/** The search results list for /search (phones and desktop). */
export function SearchResultsBody({
  query,
  searchType,
  isSearching,
  searchError,
  setQuery,
  currentResults,
  bookResults,
  userResults,
  vibeResults,
  vibePersonalised,
  understood = "",
  refined = false,
  vibePrompts,
  router,
}: {
  query: string;
  searchType: SearchType;
  isSearching: boolean;
  searchError: string | null;
  setQuery: (q: string) => void;
  currentResults: BookSearchResult[] | UserSearchResult[] | VibeSearchItem[];
  bookResults: BookSearchResult[];
  userResults: UserSearchResult[];
  vibeResults: VibeSearchItem[];
  vibePersonalised: boolean;
  /** What the backend understood the accumulated ask to be ("like Murakami · under 300 pages"). */
  understood?: string;
  /** True when this result set came from a refinement of the previous query. */
  refined?: boolean;
  vibePrompts: readonly string[];
  router: ReturnType<typeof useRouter>;
}) {
  if (query.trim()) {
    if (isSearching) {
      return (
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
          <BookLoader loadingText={searchType === "Vibe" ? "Finding your vibe..." : `Searching ${searchType === "User" ? "readers" : "books"}`} />
        </div>
      );
    }
    if (searchError) {
      return (
        <CommandEmpty className="flex min-h-[50vh] flex-col items-center justify-center px-8 text-center">
          <SearchIcon className="mb-3 size-6 text-muted-foreground/30" />
          <p className="mb-1 text-sm font-medium">Search failed</p>
          <p className="mb-4 text-xs text-muted-foreground">{searchError}</p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            Clear search
          </button>
        </CommandEmpty>
      );
    }
    if (searchType === "Vibe" && query.trim().length < 10) {
      return (
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-8 text-center">
          <div className="flex items-center gap-1">
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className={cn(
                  "h-1 w-1 rounded-full transition-colors duration-150",
                  i < query.trim().length ? "bg-foreground" : "bg-muted-foreground/20"
                )}
              />
            ))}
          </div>
          <p className="text-xs text-muted-foreground/60">A bit more to activate vibe search</p>
        </div>
      );
    }
    if (currentResults.length === 0) {
      return (
        <CommandEmpty className="flex min-h-[50vh] flex-col items-center justify-center px-8 text-center">
          <p className="mb-1 text-sm font-medium text-foreground/60">
            No {searchType === "User" ? "readers" : "books"} found
          </p>
          <p className="text-xs text-muted-foreground">No results for &ldquo;{query}&rdquo;</p>
        </CommandEmpty>
      );
    }
    return (
      <CommandGroup className="py-1">
        {searchType === "Vibe" && (vibePersonalised || understood) && (
          <div className="mb-2 flex flex-col gap-0.5 px-1">
            {/* The accumulated ask, so a reader who typed "shorter" can see
                it was applied to the previous search and not searched for
                as a word. Without this the conversation is invisible. */}
            {understood && understood.trim() !== query.trim() && (
              <p className="text-[10px] text-muted-foreground">
                {refined ? "Refined: " : "Looking for: "}
                <span className="italic">{understood}</span>
              </p>
            )}
            {vibePersonalised && (
              <div className="flex items-center gap-1.5">
                <Sparkles className="size-3 text-muted-foreground" aria-hidden />
                <p className="text-[11px] text-muted-foreground">
                  Tuned to your reading taste
                </p>
              </div>
            )}
            {/* The conversation is invisible until someone knows they can
                talk back. One tap sets the query; the hook sends it as a
                refinement of the live session. */}
            <div className="mt-1 flex flex-wrap gap-1">
              {REFINE_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setQuery(chip)}
                  className="rounded-full bg-muted/50 px-2 py-0.5 text-[10px] text-foreground/70 ring-1 ring-border/40 transition-colors hover:bg-muted"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        )}
        {searchType === "Vibe" &&
          vibeResults.map((book, index) => (
            <VibeResultRow key={`vibe-${book.id}-${index}`} book={book} router={router} />
          ))}
        {searchType === "Books" &&
          bookResults.map((book, index) => (
            <BookResultRow key={book.id ? `${book.id}-${index}` : `book-${index}`} book={book} router={router} />
          ))}
        {searchType === "User" &&
          userResults.map((user, index) => (
            <UserResultRow
              key={user.id ? `${user.id}-${index}` : `user-${index}`}
              user={user}
              router={router}
            />
          ))}
      </CommandGroup>
    );
  }

  if (searchType === "Vibe") {
    return (
      <div className="px-1 py-4">
        <p className="mb-3 px-1 text-[11px] font-medium uppercase tracking-widest text-muted-foreground/50">
          Try a feeling
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {vibePrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => setQuery(prompt)}
              className="rounded-xl bg-muted/40 px-4 py-3.5 text-left text-sm leading-snug text-foreground/80 ring-1 ring-border/40 transition-colors active:bg-muted"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 px-2 text-center">
      <BookLoader idle size="sm" />
      <p className="text-xs text-muted-foreground">
        {searchType === "User" ? "Find readers by username" : "Search by title, author, or ISBN"}
      </p>
    </div>
  );
}

function BookResultRow({ book, router }: { book: BookSearchResult; router: ReturnType<typeof useRouter> }) {
  const cover = book.imageLinks?.thumbnail || book.imageLinks?.smallThumbnail || "";
  const authors = book.authors?.join(", ") || "Unknown Author";
  const handleSelect = () => {
    if (book.id) {
      const isISBN = /^(\d{10}|\d{13})$/.test(book.id);
      const isOpenLibraryId = book.id.startsWith("OL") || book.id.startsWith("/works/");
      const isValidId = /^[a-zA-Z0-9_-]+$/.test(book.id) && !book.id.includes(" ") && !book.id.includes("+");
      if (isISBN || isOpenLibraryId || isValidId) router.push(`/b/${book.id}`);
      else router.push(`/b/${createBookSlug(book.title, book.id, book.id)}`);
    } else router.push(`/b/${createBookSlug(book.title)}`);
  };
  return (
    <CommandItem
      className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 aria-selected:bg-muted/80"
      value={`${book.id}-${book.title}`}
      onSelect={handleSelect}
      onClick={(e) => {
        e.stopPropagation();
        handleSelect();
      }}
    >
      {cover ? (
        <div className="pointer-events-none relative h-[60px] w-10 shrink-0 overflow-hidden rounded-md bg-muted shadow-sm ring-1 ring-border/30">
          <Image src={cover} alt={book.title} fill className="object-cover" sizes="40px" unoptimized />
        </div>
      ) : (
        <div className="pointer-events-none flex h-[60px] w-10 shrink-0 items-center justify-center rounded-[3px] bg-muted">
          <BookOpen className="size-4 text-muted-foreground/50" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium leading-snug">{book.title}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{authors}</p>
      </div>
    </CommandItem>
  );
}

function VibeResultRow({ book, router }: { book: VibeSearchItem; router: ReturnType<typeof useRouter> }) {
  const cover = book.imageLinks?.thumbnail || book.imageLinks?.smallThumbnail || "";
  const authors = book.authors?.join(", ") || "Unknown Author";
  const handleSelect = () => {
    if (book.id) {
      const isISBN = /^(\d{10}|\d{13})$/.test(book.id);
      const isValidId = /^[a-zA-Z0-9_-]+$/.test(book.id) && !book.id.includes(" ") && !book.id.includes("+");
      if (isISBN || isValidId) router.push(`/b/${book.id}`);
      else router.push(`/b/${createBookSlug(book.title, book.id, book.id)}`);
    } else router.push(`/b/${createBookSlug(book.title)}`);
  };
  return (
    <CommandItem
      className="flex cursor-pointer flex-col items-start gap-0 rounded-lg px-3 py-2.5"
      value={`vibe-${book.id}-${book.title}`}
      onSelect={handleSelect}
      onClick={(e) => {
        e.stopPropagation();
        handleSelect();
      }}
    >
      <div className="flex w-full items-center gap-3">
        {cover ? (
          <div className="pointer-events-none relative h-[60px] w-10 shrink-0 overflow-hidden rounded-[3px] bg-muted shadow-sm">
            <Image src={cover} alt={book.title} fill className="object-cover" sizes="40px" unoptimized />
          </div>
        ) : (
          <div className="pointer-events-none flex h-[60px] w-10 shrink-0 items-center justify-center rounded-[3px] bg-muted">
            <BookOpen className="size-4 text-muted-foreground/50" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium leading-snug">{book.title}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{authors}</p>
        </div>
      </div>
      {book.matchReason && (
        <p className="mt-1.5 px-[52px] text-[12px] leading-snug text-muted-foreground">
          {book.matchReason}
        </p>
      )}
    </CommandItem>
  );
}

function UserResultRow({ user, router }: { user: UserSearchResult; router: ReturnType<typeof useRouter> }) {
  const handleSelect = () => router.push(`/u/${encodeURIComponent(user.username)}`);
  return (
    <CommandItem
      className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5"
      value={`${user.id}-${user.username}`}
      onSelect={handleSelect}
      onClick={(e) => {
        e.stopPropagation();
        handleSelect();
      }}
    >
      <div className="pointer-events-none relative size-10 shrink-0 overflow-hidden rounded-full bg-muted">
        <Image src={user.avatar || DEFAULT_AVATAR} alt={user.username} fill className="object-cover" sizes="40px" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{user.username}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{user.name}</p>
      </div>
    </CommandItem>
  );
}
