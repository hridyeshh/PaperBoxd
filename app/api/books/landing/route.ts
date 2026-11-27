import { NextRequest, NextResponse } from "next/server";
import books from "./books.json";

// The landing wall: hand-picked books with good covers, resolved ahead of time by
// scripts/landing-books.mts (edit the list there, rerun it, commit books.json).
// Serving the snapshot keeps the wall instant; resolving every title through
// book search took ~20 s on each cold start. Tags drive the tap-three taste
// match on the client (lib/taste-match.ts).

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * GET /api/books/landing
 * Curated, recognisable covers for the signed-out landing, FAQ, case studies, 404 and Explore.
 * Shape: { books: [{ id, slug?, title, author, cover, tags }], count }.
 */
export function GET(request: NextRequest) {
  const limit = Math.min(60, Math.max(10, parseInt(request.nextUrl.searchParams.get("limit") || "60")));
  const out = shuffle(books).slice(0, limit);
  return NextResponse.json(
    { books: out, count: out.length },
    { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
  );
}
