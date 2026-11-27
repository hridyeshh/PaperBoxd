"use client";

import Image from "next/image";
import Link from "next/link";
import * as React from "react";
import { flushSync } from "react-dom";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Header } from "@/components/ui/layout/header-with-search";
import { HomeLayoutHeader } from "@/components/ui/layout/home-layout-header";
import { useIsMobile } from "@/hooks/use-media-query";
import { NotFoundPage } from "@/components/ui/pages/not-found-page";
import { Cover } from "@/components/ui/shared/cover";
import { EmptyState } from "@/components/ui/shared/empty-state";
import { bookHref } from "@/components/ui/home/shelves";

/**
 * Author page (canvas project/Author.dc.html): a dark band with the name, what
 * we know about them and a fan of their covers, then every book of theirs we
 * have. Only real data: the canvas's reader counts, ratings and "your <author>"
 * card need numbers the API doesn't return, so they are left out.
 */

type AuthorBook = {
  id: string;
  title: string;
  author: string;
  cover: string;
  year?: number | null;
};

type AuthorInfo = {
  found: boolean;
  name: string;
  description?: string;
  extract: string;
  photo_url: string;
  wikipedia_url: string;
};

const SORTS = ["Popular", "Newest", "Oldest"] as const;

function AuthorPageSkeleton({ nav }: { nav: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background [overflow-anchor:none]">
      {nav}
      <main className="pt-16 flex-1" aria-busy="true" aria-label="Loading author">
        <div className="cw-ahero">
          <div className="cw-wrap cw-ahero-in">
            <div className="flex flex-col gap-4">
              <span className="h-4 w-16 rounded bg-white/10" />
              <span className="h-3 w-14 rounded bg-white/10" />
              <span className="h-16 w-[min(480px,85%)] rounded-lg bg-white/10" />
              <span className="h-5 w-[min(360px,70%)] rounded bg-white/10" />
            </div>
            <div className="cw-afan" aria-hidden>
              {[0, 1, 2].map((i) => <span key={i} className="pb-cover !bg-white/10 !shadow-none" />)}
            </div>
          </div>
        </div>
        <div className="cw-wrap pt-12 pb-24">
          <span className="cw-sk mb-3 block h-4 w-full max-w-[680px] rounded" />
          <span className="cw-sk mb-3 block h-4 w-full max-w-[640px] rounded" />
          <span className="cw-sk mb-12 block h-4 w-2/3 max-w-[480px] rounded" />
          <div className="cw-grid-covers">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i}>
                <span className="pb-cover cw-sk !shadow-none" />
                <span className="cw-sk mt-3 block h-3.5 w-3/4 rounded" />
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

export default function AuthorDetailPage() {
  const params = useParams();
  const router = useRouter();
  const authorName =
    typeof params.authorName === "string"
      ? decodeURIComponent(params.authorName)
      : null;

  const isMobile = useIsMobile();

  const [books, setBooks] = React.useState<AuthorBook[]>([]);
  const [info, setInfo] = React.useState<AuthorInfo | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [bioOpen, setBioOpen] = React.useState(false);
  const [sort, setSort] = React.useState<(typeof SORTS)[number]>("Popular");

  React.useEffect(() => {
    if (!authorName) {
      setError("Author name is required");
      setLoading(false);
      return;
    }

    let cancelled = false;
    const encoded = encodeURIComponent(authorName);

    const load = async () => {
      setLoading(true);
      setError(null);

      const [infoRes, booksRes] = await Promise.allSettled([
        fetch(`/api/authors/info?name=${encoded}`),
        fetch(`/api/books/by-author?author=${encoded}&limit=20`),
      ]);

      if (cancelled) return;

      if (infoRes.status === "fulfilled" && infoRes.value.ok) {
        try {
          const data = (await infoRes.value.json()) as AuthorInfo;
          setInfo(data);
        } catch {
          setInfo(null);
        }
      } else {
        setInfo(null);
      }

      if (booksRes.status === "fulfilled" && booksRes.value.ok) {
        try {
          const data = (await booksRes.value.json()) as { books?: AuthorBook[] };
          setBooks(Array.isArray(data.books) ? data.books : []);
        } catch {
          setBooks([]);
        }
      } else {
        setBooks([]);
      }

      setLoading(false);
    };

    void load();
    return () => { cancelled = true; };
  }, [authorName]);

  const nav = isMobile ? <Header minimalMobile /> : <HomeLayoutHeader />;

  if (loading) return <AuthorPageSkeleton nav={nav} />;

  // NotFoundPage brings its own top bar.
  if (error || !authorName) return <NotFoundPage />;

  const hasInfo = !!(info?.found && (info.extract || info.photo_url));
  const hasBooks = books.length > 0;
  const displayName = info?.found && info.name ? info.name : authorName;
  const extract = info?.extract ?? "";
  const canToggleBio = extract.length > 280;
  const fan = books.filter((b) => b.cover).slice(0, 3);
  // Sorting by year only makes sense when most books have one.
  const canSort = books.filter((b) => b.year).length >= Math.max(2, Math.ceil(books.length / 2));
  const sorted =
    sort === "Popular" || !canSort
      ? books // the API's order
      : [...books].sort((a, b) =>
          // Undated books go last either way.
          sort === "Newest" ? (b.year ?? 0) - (a.year ?? 0) : (a.year ?? 9999) - (b.year ?? 9999),
        );

  const pickSort = (s: (typeof SORTS)[number]) => {
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (doc.startViewTransition) doc.startViewTransition(() => flushSync(() => setSort(s)));
    else setSort(s);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background [overflow-anchor:none]">
      {nav}

      <main className="pt-16 flex-1">
        <section className="cw-ahero">
          <div className="cw-wrap cw-ahero-in">
            <div className="flex min-w-0 flex-col gap-4">
              <button
                type="button"
                onClick={() => router.back()}
                className="inline-flex items-center gap-1.5 self-start text-sm text-[#D6D2CB] transition-colors hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden />
                Back
              </button>
              <div className="flex items-center gap-3">
                {info?.found && info.photo_url && (
                  <span className="cw-av cw-av-md !bg-white/10">
                    <Image src={info.photo_url} alt="" width={44} height={44} unoptimized />
                  </span>
                )}
                <p className="cw-label !text-[#D6D2CB]">Author</p>
              </div>
              <h1 className="cw-display !text-[clamp(44px,6vw,88px)] break-words">{displayName}</h1>
              {info?.description && <p className="cw-lead !text-[#D6D2CB]">{info.description}</p>}
              {hasBooks && (
                <div className="mt-2 flex flex-col">
                  <b className="cw-h2 cw-num">{books.length}</b>
                  <span className="text-sm text-[#D6D2CB]">{books.length === 1 ? "book" : "books"} on Paperboxd</span>
                </div>
              )}
            </div>
            {fan.length > 0 && (
              <div className="cw-afan" aria-hidden>
                {fan.map((b) => <Cover key={b.id} src={b.cover} title={b.title} author={b.author} sizes="170px" alt="" />)}
              </div>
            )}
          </div>
        </section>

        <div className="cw-wrap flex flex-col gap-12 pt-12 pb-24">
          {(extract || info?.wikipedia_url || (!hasInfo && !hasBooks)) && (
            <section className="flex max-w-[760px] flex-col items-start gap-4">
              {extract && <p className={canToggleBio && !bioOpen ? "cw-lead cw-clamp3" : "cw-lead"}>{extract}</p>}
              {!hasInfo && !hasBooks && <p className="cw-lead">We don’t have much on {displayName} yet.</p>}
              <div className="flex flex-wrap items-center gap-5">
                {canToggleBio && (
                  <button type="button" onClick={() => setBioOpen((v) => !v)} className="cw-link" aria-expanded={bioOpen}>
                    {bioOpen ? "Show less" : "Read more"}
                  </button>
                )}
                {info?.wikipedia_url && (
                  <a href={info.wikipedia_url} target="_blank" rel="noopener noreferrer" className="cw-link">
                    Wikipedia <ArrowUpRight className="h-[15px] w-[15px]" aria-hidden />
                  </a>
                )}
              </div>
            </section>
          )}

          <section className="flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="cw-h2">Books</h2>
              {hasBooks && canSort && (
                <div className="flex gap-2" role="group" aria-label="Sort books">
                  {SORTS.map((s) => (
                    <button key={s} type="button" onClick={() => pickSort(s)} aria-pressed={sort === s} className="cw-chip">
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {hasBooks ? (
              <div className="cw-grid-covers">
                {sorted.map((book) => (
                  <Link
                    key={book.id}
                    href={bookHref(book)}
                    className="block"
                    style={{ viewTransitionName: `ab-${book.id.replace(/[^a-zA-Z0-9_-]/g, "")}` }}
                  >
                    <Cover src={book.cover} title={book.title} author={book.author} sizes="(max-width: 720px) 30vw, 180px" />
                    <div className="cw-cap">
                      <b title={book.title}>{book.title}</b>
                      {book.year ? <span className="cw-num">{book.year}</span> : null}
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState title="No books by this author on Paperboxd yet" description="Search for one of their titles and it joins the catalogue." actionLabel="Search" actionHref="/search" />
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
