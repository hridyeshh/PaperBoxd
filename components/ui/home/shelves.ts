import { createBookSlug } from "@/lib/utils/book-slug";
import type { CommunityBook } from "@/hooks/use-community";
import type { FeedBook } from "@/hooks/use-feed";

/**
 * What home and Explore share: one book shape for every shelf source, the
 * mappers into it, and the shelves that moved off home into Explore chips
 * (keys are the `/feed?shelf=` values the home panel links to).
 */

export interface BookItem {
  id: string;
  _id?: string;
  title: string;
  authors: string[];
  cover: string;
  isbn?: string;
  isbn13?: string;
  openLibraryId?: string;
  isbndbId?: string;
  slug?: string;
  /** Server-authored reason the book is on this shelf. */
  label?: string;
  reasonType?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapBook(b: any): BookItem | null {
  const id = b?.id || b?._id;
  if (!id) return null;
  return {
    id,
    _id: b._id || id,
    title: b.title || "Unknown Title",
    authors: Array.isArray(b.authors) ? b.authors : b.authors ? [b.authors] : b.author ? [b.author] : ["Unknown Author"],
    cover: b.cover || "",
    isbn: b.isbn,
    isbn13: b.isbn13,
    openLibraryId: b.openLibraryId,
    isbndbId: b.isbndbId,
    slug: b.slug,
    // The recommendation pool ships a reason with every book ("Maya read
    // this"); dropping it made personal shelves look random.
    label: b.reason ?? b.label,
    reasonType: b.reasonType,
  };
}

export function mapFeedBook(b: FeedBook): BookItem | null {
  return mapBook({ id: b.id, title: b.title, authors: b.authors, cover: b.cover_url, reason: b.reason, reasonType: b.reasonType });
}

export function mapCommunityBooks(shelf: CommunityBook[]): BookItem[] {
  return shelf
    .filter((b) => b.cover)
    .map((b) => ({ id: b.id, _id: b.id, slug: b.slug, title: b.title, authors: [b.author], cover: b.cover, label: b.label }));
}

/** Where a book opens: slug, then a clean id (ISBN, OL, Mongo), else a title slug. */
export function bookHref(book: { id?: string; _id?: string; slug?: string; isbn?: string; isbn13?: string; openLibraryId?: string; isbndbId?: string; title: string }): string {
  if (book.slug) return `/b/${book.slug}`;
  const id = book.isbn13 || book.isbn || book.openLibraryId || book.isbndbId || book._id || book.id;
  if (id && /^[a-zA-Z0-9_/-]+$/.test(id)) return `/b/${id}`;
  return `/b/${createBookSlug(book.title)}`;
}

export type ShelfKey = "for-you" | "trending" | "rising" | "tbr" | "gems" | "taste" | "friends" | "worth" | "discover";

/** Fixed Explore chips, in order. Server modules join as `m-<kind>`. */
export const SHELVES: { key: ShelfKey; label: string; blurb: string }[] = [
  { key: "for-you", label: "For you", blurb: "Picked from your reading, your ratings, the people you follow, and the authors and genres you return to." },
  { key: "trending", label: "Trending", blurb: "Most shelved across Paperboxd in the last 7 days." },
  { key: "rising", label: "Rising", blurb: "Picking up speed faster than they were last week." },
  { key: "tbr", label: "Most added to TBR", blurb: "What readers are planning to get to." },
  { key: "gems", label: "Hidden gems", blurb: "Loved by the few readers who have found them." },
  { key: "taste", label: "Close to your taste", blurb: "Similar to the books you’ve shelved and loved." },
  { key: "discover", label: "Discover", blurb: "New arrivals and reader favourites." },
  { key: "friends", label: "Friends are reading", blurb: "Read or liked by people you follow." },
  { key: "worth", label: "Worth your shelf", blurb: "Picked for you from what you’ve read, rated and followed." },
];

export const moduleShelfKey = (kind: string) => `m-${kind}`;
