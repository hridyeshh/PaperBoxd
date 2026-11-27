"use client";

import * as React from "react";
import { ArrowRight, ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Cover } from "@/components/ui/shared/cover";
import { useRecImpression, trackRecClick } from "@/hooks/use-rec-impression";
import { RecFeedback } from "@/components/ui/book/rec-feedback";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/primitives/dialog";

// TypeScript interface for each book in the carousel
export interface BookCarouselBook {
  id: string;
  title: string;
  author: string;
  cover: string;
  /** Server-authored "why this book" line, when the source provides one. */
  reason?: string;
  reasonType?: string;
  /** Position on a ranked shelf (Trending); draws the rank badge. */
  rank?: number;
  /** Overrides `/b/{id}` (community books open by slug). */
  href?: string;
}

// Props for the main BookCarousel component
export interface BookCarouselProps {
  title: string;
  subtitle: string;
  books: BookCarouselBook[];
  className?: string;
  /** Replaces the "View all" control (home: "Why these?", "Explore"). */
  actions?: React.ReactNode;
  /** Caption is title + reason (author when there is none), as on home's Picked for you. */
  reasonAsCaption?: boolean;
  /** Off for shelves that aren't recommendations, so they stay out of the rec funnel. */
  impressions?: boolean;
}

// Sub-component for individual book cards in the carousel
const BookCard = ({ book, reasonAsCaption, impressions = true }: { book: BookCarouselBook; reasonAsCaption?: boolean; impressions?: boolean }) => {
  const router = useRouter();
  // Impressions are what the discovery funnel divides by, so they are counted
  // on visibility rather than on render — see useRecImpression.
  const impressionRef = useRecImpression(book.id, book.reasonType, impressions);

  // Feedback opens in place rather than in a popover: a rail card is 140px
  // wide and anything floating over it lands half off-screen on a phone.
  const [showFeedback, setShowFeedback] = React.useState(false);
  const [dismissed, setDismissed] = React.useState(false);

  // Once a reader has answered, the card going away is the confirmation that
  // the answer registered. Leaving it in place reads as the button doing
  // nothing, which is how people learn to stop giving feedback.
  if (dismissed) return null;

  if (showFeedback) {
    return (
      <div className="w-[112px] flex-shrink-0 rounded-xl bg-card p-3 shadow-[0_0_0_1px_var(--border)] md:w-[150px]">
        <p className="mb-2 text-[11px] font-medium leading-tight line-clamp-2">{book.title}</p>
        <RecFeedback
          bookId={book.id}
          reasonType={book.reasonType}
          onResolved={(v) => {
            // "Love it" is a reason to keep the book in front of them, not to
            // take it away.
            if (v !== "loved") setDismissed(true);
            else setShowFeedback(false);
          }}
        />
      </div>
    );
  }

  return (
    <div
      ref={impressionRef}
      className="group pb-cover-lift relative w-[112px] flex-shrink-0 cursor-pointer snap-start md:w-[150px]"
      onClick={() => {
        try {
          if (impressions) trackRecClick(book.id, book.reasonType);
          router.push(book.href ?? `/b/${book.id}`);
        } catch (error) {
          console.error("Navigation error:", error);
        }
      }}
    >
      {impressions && <button
        type="button"
        aria-label={`Give feedback on ${book.title}`}
        onClick={(e) => {
          e.stopPropagation();
          setShowFeedback(true);
        }}
        className="absolute right-1.5 top-1.5 z-10 rounded-full bg-background/85 p-1 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
      >
        <MoreHorizontal className="h-3.5 w-3.5" />
      </button>}
      {book.rank && <span className="cw-rank" aria-label={`Number ${book.rank}`}>{book.rank}</span>}
      {/* Covers sit on the page, no card around them. */}
      <Cover src={book.cover} title={book.title} author={book.author} sizes="150px" />
      <div className="cw-cap">
        <b>{book.title}</b>
        <span title={reasonAsCaption ? book.reason : undefined}>{reasonAsCaption ? book.reason || book.author : book.author}</span>
        {!reasonAsCaption && book.reason && (
          <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground line-clamp-2">
            {book.reason}
          </p>
        )}
      </div>
    </div>
  );
};

// View All Books Dialog Component
const ViewAllBooksDialog = ({ 
  open, 
  onOpenChange, 
  title, 
  books 
}: { 
  open: boolean; 
  onOpenChange: (open: boolean) => void; 
  title: string;
  books: BookCarouselBook[];
}) => {
  const router = useRouter();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col w-[95vw] sm:w-full">
        <DialogHeader>
          <DialogTitle className="cw-h3">{title}</DialogTitle>
          <DialogDescription className="text-sm">
            Browse all {books.length} books
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto pr-2 scrollbar-hide">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 p-3 sm:p-4">
            {books.map((book) => (
              <div
                key={book.id}
                className="group pb-cover-lift flex flex-col gap-2 cursor-pointer"
                onClick={() => {
                  try {
                  router.push(`/b/${book.id}`);
                  onOpenChange(false);
                  } catch (error) {
                    console.error("Navigation error:", error);
                  }
                }}
              >
                <Cover
                  src={book.cover}
                  title={book.title}
                  author={book.author}
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
                />
                <div>
                  <h3 className="text-xs font-semibold text-foreground line-clamp-2 leading-tight">{book.title}</h3>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{book.author}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// Main BookCarousel component: a Cover Wall shelf (label + heading, covers
// on the page, scroll-snap). `subtitle` is the small label above the title.
export const BookCarousel = React.forwardRef<HTMLDivElement, BookCarouselProps>(
  ({ title, subtitle, books, className, actions, reasonAsCaption, impressions }, ref) => {
    const carouselRef = React.useRef<HTMLDivElement>(null);
    const [isAtStart, setIsAtStart] = React.useState(true);
    const [isAtEnd, setIsAtEnd] = React.useState(false);
    const [viewAllOpen, setViewAllOpen] = React.useState(false);

    const scroll = (direction: "left" | "right") => {
      const el = carouselRef.current;
      if (el) el.scrollBy({ left: el.clientWidth * 0.8 * (direction === "right" ? 1 : -1), behavior: "smooth" });
    };

    const checkScrollPosition = React.useCallback(() => {
      if (carouselRef.current) {
        const { scrollLeft, scrollWidth, clientWidth } = carouselRef.current;
        setIsAtStart(scrollLeft < 10);
        setIsAtEnd(scrollWidth - scrollLeft - clientWidth < 10);
      }
    }, []);

    React.useEffect(() => {
      const el = carouselRef.current;
      if (!el) return;
      el.addEventListener("scroll", checkScrollPosition, { passive: true });
      checkScrollPosition();
      return () => el.removeEventListener("scroll", checkScrollPosition);
    }, [checkScrollPosition, books]);

    if (books.length === 0) {
      return null;
    }

    return (
      <>
        <section ref={ref} className={cn("w-full", className)}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-5">
            <div className="flex min-w-0 flex-col gap-1">
              {subtitle && <p className="cw-label">{subtitle}</p>}
              <h2 className="cw-h2">{title}</h2>
            </div>
            <div className="flex items-center gap-2">
              {actions ?? (
                <button type="button" className="cw-link" onClick={() => setViewAllOpen(true)}>
                  View all <ArrowRight className="h-[15px] w-[15px]" aria-hidden />
                </button>
              )}
              <span className="hidden gap-1.5 pl-2 md:flex">
                <button type="button" onClick={() => scroll("left")} disabled={isAtStart} aria-label="Scroll left" className="cw-btn cw-btn-line cw-btn-icon !h-9 !w-9 disabled:opacity-30">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => scroll("right")} disabled={isAtEnd} aria-label="Scroll right" className="cw-btn cw-btn-line cw-btn-icon !h-9 !w-9 disabled:opacity-30">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </span>
            </div>
          </div>

          <div ref={carouselRef} className="scrollbar-hide -mx-0.5 snap-x snap-proximity overflow-x-auto">
            <div className={cn("flex gap-3.5 px-0.5 pb-[18px] md:gap-6", books.some((b) => b.rank) ? "pt-4 pl-2" : "pt-2.5")}>
              {books.map((book) => (
                <BookCard key={book.id} book={book} reasonAsCaption={reasonAsCaption} impressions={impressions} />
              ))}
            </div>
          </div>
        </section>

        <ViewAllBooksDialog
          open={viewAllOpen}
          onOpenChange={setViewAllOpen}
          title={title}
          books={books}
        />
      </>
    );
  }
);

BookCarousel.displayName = "BookCarousel";

