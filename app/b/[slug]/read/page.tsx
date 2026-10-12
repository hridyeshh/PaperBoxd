import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Playfair_Display } from "next/font/google";
import { ArrowLeft } from "lucide-react";
import { bookApi } from "@/lib/api/endpoints";
import { fetchGutenbergText } from "@/lib/gutenberg";
import { cn } from "@/lib/utils";
import type { ReadLinks } from "@/components/ui/book/read-now-section";

const playfair = Playfair_Display({ subsets: ["latin"], display: "swap", weight: ["400", "700"] });

interface BookDetail {
  volumeInfo: { title: string; authors?: string[] };
  read_links?: ReadLinks | null;
}

/**
 * /b/[slug]/read — public-domain reader. Server-rendered: the Gutenberg text
 * is fetched and sanitized on the server (lib/gutenberg.ts), then set into
 * our own page shell. The Gutenberg URL is taken from the book's read_links,
 * never from the request.
 */
async function loadBook(slug: string): Promise<BookDetail | null> {
  const { data, status } = await bookApi.getBySlug(slug);
  return status < 400 ? (data as BookDetail) : null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const book = await loadBook((await params).slug);
  return { title: book ? `Read ${book.volumeInfo.title} · PaperBoxd` : "Read · PaperBoxd" };
}

export default async function ReadPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const book = await loadBook(slug);
  const url = book?.read_links?.is_public_domain ? book.read_links.gutenberg_html_url : null;
  if (!book || !url) notFound();

  const text = await fetchGutenbergText(url);
  if (!text) notFound();

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-[42rem] items-center gap-3 px-4 py-3">
          <Link
            href={`/b/${encodeURIComponent(slug)}`}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to book
          </Link>
          <span className="ml-auto truncate text-sm font-semibold">{book.volumeInfo.title}</span>
        </div>
      </header>

      <article
        className={cn(
          playfair.className,
          "gutenberg-text mx-auto max-w-[42rem] px-4 py-10 text-[1.0625rem] leading-[1.75]",
        )}
        dangerouslySetInnerHTML={{ __html: text.html }}
      />

      <footer className="mx-auto max-w-[42rem] px-4 pb-16 text-xs text-muted-foreground">
        Text from{" "}
        <a href={text.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">
          Project Gutenberg
        </a>
        , free of copyright in the United States. Check your own country&apos;s copyright before using it elsewhere.
      </footer>
    </main>
  );
}
