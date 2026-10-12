"use client";

import Link from "next/link";
import { BookOpen, ExternalLink } from "lucide-react";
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
    { label: "Google Play Books", href: links.google_play_buy_link },
    { label: "Apple Books", href: links.apple_books_url },
    { label: "Find at your library", href: links.worldcat_url },
  ].filter((s): s is { label: string; href: string } => !!s.href);

  return (
    <div className={cn("bg-card border border-border rounded-2xl p-4", className)}>
      <div className="text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground font-semibold mb-3">
        Read now
      </div>
      <div className="flex flex-col gap-2">
        {readFree && (
          <Link
            href={`/b/${encodeURIComponent(slug)}/read`}
            className="flex items-center justify-between gap-3 rounded-lg bg-[#b85c38] px-3 py-2 text-sm font-semibold text-white hover:bg-[#a04f30] transition-colors"
          >
            <span className="flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              Read free
            </span>
            <span className="text-xs font-normal opacity-80">Public domain</span>
          </Link>
        )}
        {stores.map((s) => (
          <a
            key={s.label}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted transition-colors"
          >
            <span className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#b85c38]" />
              {s.label}
            </span>
            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
          </a>
        ))}
      </div>
    </div>
  );
}
