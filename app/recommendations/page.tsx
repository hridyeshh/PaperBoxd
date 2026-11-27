"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bookmark, Check, X } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { HomeLayoutHeader } from "@/components/ui/layout/home-layout-header";
import BookLoader from "@/components/ui/features/book-loader";
import { Cover } from "@/components/ui/shared/cover";
import { createBookSlug } from "@/lib/utils/book-slug";
import { track } from "@/lib/analytics";

// "Picked for you" (canvas: Recommendations). The top picks are dealt one at a
// time with their reason and three real answers; the rest sit in a grid.
// ponytail: the board's tune chips, % match and friend proof have no API, so
// they're left out rather than faked. `confidence` is the backend's own words.

const carouselTypes = ["recommended", "friends", "favorites", "authors", "genres", "continue-reading"] as const;
const DECK_SIZE = 8;

type Pick = {
  id: string;
  title: string;
  author: string;
  cover: string;
  isbn?: string;
  isbn13?: string;
  reason?: string;
  reasonType?: string;
  confidence?: string;
};

type RawPick = Partial<Pick> & { _id?: string; authors?: string[]; cover_url?: string };

/** Older cached responses carry only the reason string. */
function reasonTypeOf(p: Pick): string | undefined {
  if (p.reasonType) return p.reasonType;
  const r = p.reason ?? "";
  if (!r) return undefined;
  if (r.includes("read this") || r.includes("loved this")) return "social";
  if (r.startsWith("You read")) return "author";
  if (r.startsWith("Matches your")) return "genre";
  if (r === "Picked for you") return "favorites";
  if (r === "Something different") return "explore";
  return "cold";
}

function feedback(body: Record<string, unknown>) {
  // Fire-and-forget telemetry; a failed write never blocks the deal.
  fetch("/api/recommendations/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => {});
}

const hrefOf = (p: Pick) => `/b/${createBookSlug(p.title, p.isbn13 || p.isbn, p.id)}`;

export default function RecommendationsPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [picks, setPicks] = useState<Pick[]>([]);
  const [loading, setLoading] = useState(true);
  const [idx, setIdx] = useState(0);
  const [out, setOut] = useState<"" | "l" | "r" | "u">("");
  const [saved, setSaved] = useState<Pick[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const results = await Promise.all(
        carouselTypes.map((type) =>
          fetch(`/api/books/personalized?type=${type}&limit=20`)
            .then((r) => (r.ok ? r.json() : { recommendations: [] }))
            .then((d) => (d.books || d.recommendations || []) as RawPick[])
            .catch(() => [] as RawPick[])
        )
      );
      // Merge and de-duplicate by id.
      const seen = new Set<string>();
      const merged: Pick[] = [];
      for (const raw of results.flat()) {
        const id = raw.id || raw._id || "";
        if (!id || seen.has(id) || !raw.title) continue;
        seen.add(id);
        merged.push({
          id,
          title: raw.title,
          author: raw.author || raw.authors?.[0] || "",
          cover: raw.cover || raw.cover_url || "",
          isbn: raw.isbn,
          isbn13: raw.isbn13,
          reason: raw.reason,
          reasonType: raw.reasonType,
          confidence: raw.confidence,
        });
      }
      setPicks(merged);
      setIdx(0);
      if (merged.length > 0) {
        feedback({ items: merged.map((p) => ({ book_id: p.id, reason_type: reasonTypeOf(p) })), event_type: "impression" });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) { router.push("/auth"); return; }
    void load();
  }, [isAuthenticated, authLoading, router, load]);

  useEffect(() => {
    if (!out) return;
    const t = setTimeout(() => { setOut(""); setIdx((i) => i + 1); }, 420);
    return () => clearTimeout(t);
  }, [out]);

  const deck = picks.slice(0, DECK_SIZE);
  const rest = picks.slice(DECK_SIZE);
  const top = deck[idx];

  const open = (p: Pick) => feedback({ book_id: p.id, reason_type: reasonTypeOf(p), event_type: "click" });

  const answer = (verdict: "not_for_me" | "already_read") => {
    if (!top || out) return;
    feedback({ book_id: top.id, verdict, reason_type: reasonTypeOf(top) });
    setOut(verdict === "not_for_me" ? "l" : "u");
  };

  const keep = () => {
    if (!top || out || !user?.username) return;
    const pick = top;
    setOut("r");
    const body: Record<string, unknown> = { type: "tbr", bookId: pick.id };
    const isbn = (pick.isbn13 || pick.isbn || "").replace(/[^0-9X]/gi, "");
    if (isbn) body.isbndbId = isbn;
    void fetch(`/api/users/${encodeURIComponent(user.username)}/books`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          toast.error(typeof err?.error === "string" ? err.error : "Could not save to your wall");
          return;
        }
        track("book_added_to_shelf", {}, pick.id);
        setSaved((s) => [...s, pick]);
      })
      .catch(() => toast.error("Could not save to your wall"));
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background">
        <HomeLayoutHeader />
        <main className="cw-wrap flex min-h-screen items-center justify-center">
          <BookLoader size="md" loadingText="Finding your next read…" />
        </main>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <div className="min-h-screen bg-background">
      <HomeLayoutHeader />
      <main className="cw-wrap pt-[104px] pb-24">
        <div className="mb-7 flex flex-col gap-2">
          <h1 className="cw-h1">Picked for you</h1>
          <p className="cw-lead">From your ratings, the authors and genres you read, and what readers you follow loved.</p>
        </div>

        {picks.length === 0 ? (
          <div className="cw-panel flex flex-col items-start gap-3 p-8">
            <b className="cw-h3">No recommendations yet</b>
            <p className="text-sm text-muted-foreground">
              Add some books to your library and we&apos;ll start personalizing your picks.
            </p>
            <Link href="/feed" className="cw-btn cw-btn-ink cw-btn-sm">Browse Explore</Link>
          </div>
        ) : (
          <section className="cw-deal">
            <div className="cw-deal-table">
              {top ? (
                <>
                  <div className="cw-deck">
                    {deck.slice(idx, idx + 3).map((p, k) => (
                      <Link
                        key={p.id}
                        href={hrefOf(p)}
                        onClick={() => open(p)}
                        tabIndex={k === 0 ? 0 : -1}
                        aria-hidden={k !== 0}
                        className={`cw-deck-card c${k}${k === 0 && out ? ` out-${out}` : ""}`}
                      >
                        <Cover src={p.cover} title={p.title} author={p.author} sizes="250px" />
                      </Link>
                    ))}
                  </div>
                  <div key={top.id} className="cw-deal-why cw-rise">
                    <span className="cw-label">{idx + 1} of {deck.length}</span>
                    {top.confidence && (
                      <span className="inline-flex h-8 w-max items-center rounded-full bg-[var(--surface-2)] px-3 text-[13px] font-semibold">
                        {top.confidence}
                      </span>
                    )}
                    <div className="flex flex-col gap-1">
                      <Link href={hrefOf(top)} onClick={() => open(top)} className="cw-h1 !text-[40px] hover:underline">
                        {top.title}
                      </Link>
                      {top.author && (
                        <Link href={`/authors/${encodeURIComponent(top.author)}`} className="cw-lead text-muted-foreground hover:text-foreground">
                          {top.author}
                        </Link>
                      )}
                    </div>
                    {top.reason && <p className="text-[15px] leading-relaxed text-[var(--ink-2)]">{top.reason}</p>}
                    <div className="mt-2 flex flex-wrap gap-2.5">
                      <button type="button" className="cw-btn cw-btn-line" onClick={() => answer("not_for_me")}>
                        <X className="h-4 w-4" aria-hidden />Not for me
                      </button>
                      <button type="button" className="cw-btn cw-btn-line" onClick={() => answer("already_read")}>
                        <Check className="h-4 w-4" aria-hidden />Already read
                      </button>
                      <button type="button" className="cw-btn cw-btn-ink" onClick={keep}>
                        <Bookmark className="h-4 w-4" aria-hidden />Save to wall
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="cw-rise flex flex-col items-start gap-3.5">
                  <span className="cw-label">All dealt</span>
                  <h2 className="cw-h1 !text-[40px]">That&apos;s today&apos;s stack.</h2>
                  <p className="cw-lead">Every yes and no you gave just made them sharper.</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="cw-btn cw-btn-ink" onClick={() => void load()}>Deal again</button>
                    <Link href="/feed" className="cw-btn cw-btn-line">Browse Explore</Link>
                  </div>
                </div>
              )}
            </div>

            <aside className="cw-deal-saved">
              <div className="flex items-center justify-between">
                <b className="cw-h3">Saved to your wall</b>
                <span className="cw-num text-muted-foreground">{saved.length}</span>
              </div>
              <div className="cw-deal-saved-row">
                {saved.map((p) => (
                  <Link key={p.id} href={hrefOf(p)} aria-label={p.title}>
                    <Cover src={p.cover} title={p.title} sizes="58px" />
                  </Link>
                ))}
                {saved.length === 0 && (
                  <p className="text-sm text-muted-foreground">Books you save land here, and on your procrastination wall.</p>
                )}
              </div>
              <hr className="border-[var(--border)]" />
              <div className="flex flex-col gap-2">
                <span className="cw-label">How picks work</span>
                <p className="text-sm text-muted-foreground">
                  Picks come from your ratings, the authors and genres you read, and the readers you follow.
                  &ldquo;Not for me&rdquo; takes a book out for good; &ldquo;Already read&rdquo; tells us you&apos;ve been there.
                </p>
              </div>
            </aside>
          </section>
        )}

        {rest.length > 0 && (
          <section className="cw-sec-sm !pb-0">
            <div className="mb-6 flex flex-col gap-1">
              <p className="cw-label">Also for you</p>
              <h2 className="cw-h2">The rest of your picks</h2>
            </div>
            <div className="cw-grid-covers">
              {rest.map((p) => (
                <Link key={p.id} href={hrefOf(p)} onClick={() => open(p)} className="cw-rise min-w-0">
                  <Cover src={p.cover} title={p.title} author={p.author} sizes="160px" />
                  <div className="cw-cap">
                    <b>{p.title}</b>
                    <span>{p.reason || p.author}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
