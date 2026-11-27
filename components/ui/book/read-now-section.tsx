"use client";

import Link from "next/link";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

/** `read_links` on the single-book detail response (backend docs/API.md). */
export interface ReadLinks {
  google_play_buy_link: string | null;
  apple_books_url: string | null;
  amazon_search_url: string;
  worldcat_url: string;
  is_public_domain: boolean;
  gutenberg_id: number | null;
  gutenberg_html_url: string | null;
  gutenberg_epub_url: string | null;
}

/**
 * Where a reader can get the text of a book. Sidebar card on the book page;
 * hides any store that doesn't carry the book.
 */
export function ReadNowSection({
  links,
  slug,
  className,
}: {
  links?: ReadLinks | null;
  /** Book page slug; enables the in-app "Read free" reader for public-domain books. */
  slug?: string;
  className?: string;
}) {
  if (!links) return null;
  const readFree = links.is_public_domain && links.gutenberg_html_url && slug;

  const stores = [
    { label: "Amazon Kindle", href: links.amazon_search_url },
    { label: "Apple Books", href: links.apple_books_url },
    { label: "Google Play Books", href: links.google_play_buy_link },
    { label: "Find at your library", href: links.worldcat_url },
  ].filter((s): s is { label: string; href: string } => !!s.href);

  if (!readFree && !stores.length) return null;

  return (
    <section className={cn("cw-card px-[22px] py-2", className)} aria-label="Read it">
      {readFree && (
        <Link href={`/b/${encodeURIComponent(slug)}/read`} className="cw-btn cw-btn-ink my-3 w-full">
          <BookOpen className="h-4 w-4" />
          Read free · public domain
        </Link>
      )}
      <div className="cw-buy">
        {stores.map((s) => (
          <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer">
            {s.label}
            <ArrowUpRight className="h-[15px] w-[15px]" aria-hidden />
          </a>
        ))}
      </div>
    </section>
  );
}
