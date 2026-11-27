"use client";

// 404 — "Out of print." The canvas's NotFound board: the app's top bar, the
// message and a lost-and-found on the left, a wall of curated covers with one
// empty "404" slot on the right. "Shuffle the void" turns the covers.

import { useState } from "react";
import Link from "next/link";
import { useLandingBooks, type LandingBook } from "@/components/ui/landing/books";
import { Cover } from "@/components/ui/shared/cover";
import { Header } from "@/components/ui/layout/header-with-search";
import { HomeLayoutHeader } from "@/components/ui/layout/home-layout-header";
import { useIsMobile } from "@/hooks/use-media-query";

const TILES = 18;
const GAP_AT = 8;

/** Curated titles (all on the landing wall) with the board's notes. */
const FOUND = [
  { title: "Piranesi", author: "Susanna Clarke", why: "A house of endless halls. Fitting." },
  { title: "The Midnight Library", author: "Matt Haig", why: "Every page you didn't open." },
  { title: "Station Eleven", author: "Emily St. John Mandel", why: "Starting over after something goes missing." },
];

const href = (b: Pick<LandingBook, "slug" | "title">) =>
  b.slug ? `/b/${b.slug}` : `/search?q=${encodeURIComponent(b.title)}`;

export function NotFoundPage() {
  const isMobile = useIsMobile();
  const { books, loading } = useLandingBooks();
  const [seed, setSeed] = useState(0);

  const found = FOUND.map((f) => {
    const hit = books.find((b) => b.title.toLowerCase() === f.title.toLowerCase());
    return { ...f, src: hit?.src, slug: hit?.slug };
  });

  return (
    <div className="flex min-h-screen flex-col">
      {isMobile ? <Header minimalMobile /> : <HomeLayoutHeader />}
      <main className="cw-wrap cw-nf">
        <div className="flex flex-col gap-6">
          <p className="cw-label">Error 404 · shelf not found</p>
          <h1 className="cw-display">Out of print.</h1>
          <p className="cw-lead">This page was moved, renamed or never written. The rest of the library is fine.</p>
          <div className="flex flex-wrap gap-2">
            <Link href="/" className="cw-btn cw-btn-ink cw-btn-lg">Back to your wall</Link>
            <button type="button" className="cw-btn cw-btn-line cw-btn-lg" onClick={() => setSeed((s) => s + 1)}>
              Shuffle the void
            </button>
          </div>
          <div className="mt-2 flex flex-col gap-2">
            <span className="cw-label">Lost and found · try one of these</span>
            {found.map((f) => (
              <Link key={f.title} href={href(f)} className="cw-nf-found">
                <Cover src={f.src} title={f.title} author={f.author} className="w-10 shrink-0" sizes="40px" />
                <span className="flex min-w-0 flex-col">
                  <b className="text-sm font-semibold">{f.title}</b>
                  <span className="text-xs text-muted-foreground">{f.why}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="cw-nf-wall" aria-hidden="true">
          {Array.from({ length: TILES }, (_, i) => {
            if (i === GAP_AT) return <span key="gap" className="cw-nf-gap">404</span>;
            // Empty cover slots until the curated wall loads, so typeset fallbacks don't flash first.
            if (loading) return <span key={i} className="pb-cover" />;
            const b = books[(i * 7 + seed * 5) % books.length];
            // A new key per shuffle remounts the tile, which replays the turn.
            return (
              <span key={`${seed}-${i}`} className={seed ? "cw-nf-turn" : undefined} style={{ animationDelay: `${i * 35}ms` }}>
                <Cover src={b.src} title={b.title} author={b.author} sizes="(max-width: 900px) 25vw, 140px" />
              </span>
            );
          })}
        </div>
      </main>
    </div>
  );
}
