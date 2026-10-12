import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Playfair_Display } from "next/font/google";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import { ArrowLeft } from "lucide-react";
import { goFetch } from "@/lib/api/endpoints";
import { cn } from "@/lib/utils";
import type { DailyAtom, DailyBook } from "@/hooks/use-feed";
import { DailyShareButton } from "@/components/ui/home/daily";
import { fromLine, readTime } from "@/lib/daily";

const playfair = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "600", "700"],
  style: ["normal", "italic"],
});

type Props = { params: Promise<{ slug: string }> };

/**
 * /daily/[slug] — one Paperboxd Daily atom, the level-two read behind a home
 * card. Public and server-rendered: a shared link has to open, and preview,
 * for someone who has never signed in.
 */
async function loadAtom(slug: string): Promise<DailyAtom | null> {
  try {
    const { data, status } = await goFetch<DailyAtom>(`/api/v1/daily/${encodeURIComponent(slug)}`, {
      next: { revalidate: 300 },
    });
    return status < 400 && data?.title ? data : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const atom = await loadAtom((await params).slug);
  if (!atom) return { title: "Paperboxd Daily" };
  const description = atom.dek || (atom.books.length ? `Explored through ${fromLine(atom.books)}.` : undefined);
  return {
    title: `${atom.title} · Paperboxd Daily`,
    description,
    openGraph: { title: atom.title, description, siteName: "PaperBoxd", type: "article" },
    twitter: { card: "summary", title: atom.title, description },
  };
}

const markdown = (serif: string): Components => ({
  p: ({ children }) => <p className="mt-5 first:mt-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  blockquote: ({ children }) => (
    <blockquote className={cn(serif, "my-8 border-l-2 border-foreground pl-5 text-[1.3rem] italic leading-snug text-foreground [&_p]:mt-3")}>
      {children}
    </blockquote>
  ),
  a: ({ href, children }) => (
    <a href={href} className="underline underline-offset-2 hover:opacity-80">
      {children}
    </a>
  ),
});

function bookHref(b: DailyBook): string {
  return `/b/${encodeURIComponent(b.slug || b.id)}`;
}

function BookCover({ book, width }: { book: DailyBook; width: number }) {
  return (
    <div className="relative shrink-0 overflow-hidden rounded-md bg-muted shadow-sm" style={{ width, aspectRatio: "2/3" }}>
      {book.cover_url ? (
        <Image src={book.cover_url} alt="" fill className="object-cover" sizes={`${width}px`} unoptimized />
      ) : (
        <div className="absolute inset-0" style={{ background: `hsl(${(book.title.charCodeAt(0) * 7) % 360},35%,45%)` }} />
      )}
    </div>
  );
}

/** A rabbit hole's path: numbered, joined, each step saying why it is next. */
function Path({ books }: { books: DailyBook[] }) {
  return (
    <ol className="mt-10 border-y border-border py-6">
      {books.map((b, i) => (
        <li key={b.id} className="relative flex gap-4 pb-6 last:pb-0">
          {i < books.length - 1 && <span className="absolute left-[27px] top-[92px] bottom-2 w-px bg-border" aria-hidden />}
          <Link href={bookHref(b)} className="shrink-0">
            <BookCover book={b} width={56} />
          </Link>
          <div className="min-w-0 pt-1">
            <div className="font-mono text-[10px] tracking-[0.22em] uppercase text-muted-foreground">
              Step {String(i + 1).padStart(2, "0")}
            </div>
            <Link href={bookHref(b)} className={cn(playfair.className, "mt-0.5 block text-lg font-semibold leading-tight hover:underline")}>
              {b.title}
            </Link>
            <div className="text-xs text-muted-foreground">{b.authors?.[0]}</div>
            {b.note && <p className="mt-2 text-sm leading-snug text-foreground/80">{b.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Every other atom's books: what they are, and why each is here. */
function BooksBehind({ books }: { books: DailyBook[] }) {
  return (
    <section className="mt-12 border-t border-border pt-6">
      <h2 className="font-mono text-[10.5px] tracking-[0.22em] uppercase text-muted-foreground">
        {books.length === 1 ? "The book behind this" : "The books behind this"}
      </h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {books.map((b) => (
          <li key={b.id}>
            <Link href={bookHref(b)} className="group flex gap-3">
              <BookCover book={b} width={52} />
              <div className="min-w-0">
                <div className={cn(playfair.className, "font-semibold leading-tight group-hover:underline")}>{b.title}</div>
                <div className="text-xs text-muted-foreground">{b.authors?.[0]}</div>
                {b.note && <p className="mt-1.5 text-[13px] leading-snug text-foreground/75">{b.note}</p>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function DailyAtomPage({ params }: Props) {
  const { slug } = await params;
  const atom = await loadAtom(slug);
  if (!atom) notFound();

  const lead = atom.books[0];
  const isPath = atom.kind === "rabbit_hole";

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-[42rem] items-center gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Paperboxd
          </Link>
          <DailyShareButton atom={atom} className="ml-auto" />
        </div>
      </header>

      <article className="mx-auto max-w-[42rem] px-4 pt-10 pb-16">
        <div className="font-mono text-[10.5px] tracking-[0.22em] uppercase text-muted-foreground">
          Paperboxd Daily · {atom.eyebrow} · {readTime(atom.read_seconds)} read
        </div>
        <h1 className={cn(playfair.className, "mt-3 text-[34px] font-semibold leading-[1.08] tracking-tight text-balance sm:text-5xl")}>
          {atom.title}
        </h1>
        {atom.dek && (
          <p className={cn(playfair.className, "mt-4 text-xl italic leading-snug text-muted-foreground")}>{atom.dek}</p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
          <span className="font-mono tracking-[0.08em]">{atom.provenance}</span>
          {atom.books.length > 0 && (
            <span>
              From <em className={cn(playfair.className, "text-foreground")}>{fromLine(atom.books)}</em>
            </span>
          )}
        </div>

        {isPath && atom.books.length > 0 && <Path books={atom.books} />}

        <div className={cn(playfair.className, "mt-10 text-[1.0625rem] leading-[1.75] text-foreground/90")}>
          <ReactMarkdown components={markdown(playfair.className)}>{atom.body ?? ""}</ReactMarkdown>
        </div>

        {(atom.source_note || atom.source_url) && (
          <p className="mt-8 text-xs text-muted-foreground">
            {atom.source_note}
            {atom.source_url && (
              <>
                {" "}
                <a href={atom.source_url} target="_blank" rel="noopener noreferrer" className="underline">
                  {atom.kind === "passage" ? "Full text at Project Gutenberg" : "Source"}
                </a>
              </>
            )}
          </p>
        )}

        {!isPath && atom.books.length > 0 && <BooksBehind books={atom.books} />}

        {lead && (
          <div className="mt-12 rounded-2xl bg-foreground p-6 text-background sm:p-8">
            <div className="font-mono text-[10px] tracking-[0.22em] uppercase text-background/60">
              {isPath ? "Start the path" : "Go further"}
            </div>
            <p className={cn(playfair.className, "mt-2 text-2xl font-semibold leading-tight")}>
              Want to read the book behind this?
            </p>
            <Link
              href={bookHref(lead)}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-background px-5 py-2.5 text-sm font-semibold text-foreground hover:opacity-90"
            >
              Open <em className={playfair.className}>{lead.title}</em> →
            </Link>
          </div>
        )}

        <p className={cn(playfair.className, "mt-10 text-center text-[15px] italic text-muted-foreground")}>
          Something worth thinking about, every day, on your{" "}
          <Link href="/" className="underline underline-offset-2 hover:text-foreground">
            Paperboxd home
          </Link>
          .
        </p>
      </article>
    </main>
  );
}
