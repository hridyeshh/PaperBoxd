"use client";

// Social proof for the book page. Every claim here is counted off the shelf by
// GET /api/v1/books/{id}/social — nothing is illustrative, and each block hides
// itself when the data does not support a claim.

import Link from "next/link";
import Image from "next/image";
import { Cover } from "@/components/ui/shared/cover";
import type { BookSocial, BookSocialFriend } from "@/hooks/use-book-social";
import { friendsSentence } from "@/hooks/use-book-social";

/** Google's averages arrive as raw floats (4.6041665); one decimal is plenty. */
export function oneDecimal(v: number | null | undefined): string | null {
  if (v == null || isNaN(v)) return null;
  return (Math.round(v * 10) / 10).toFixed(1);
}

// Cover Wall avatar pastels (cw.css .a1–.a6), picked by name so a person keeps theirs.
const AV_BG = ["#E8D5BC", "#CADBC5", "#C5D2E0", "#E2C9D6", "#EADFA6", "#D3CCE8"];
export function avatarBg(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return AV_BG[Math.abs(h) % AV_BG.length];
}

export function Avatar({ src, name, className = "" }: { src: string | null | undefined; name: string; className?: string }) {
  return (
    <span className={`cw-av ${className}`} style={src ? undefined : { background: avatarBg(name) }}>
      {src ? <Image src={src} alt="" width={44} height={44} unoptimized /> : name.charAt(0).toUpperCase()}
    </span>
  );
}

const STAR = "M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.3l-5.6 2.9 1.1-6.3L2.9 9.5l6.3-.9z";

/** Read-only 14px stars in currentColor; `value` rounds to the nearest star. */
export function Stars({ value, label }: { value: number; label?: string }) {
  const n = Math.round(value);
  return (
    <span className="cw-stars" role="img" aria-label={label ?? `${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 24 24" className={i <= n ? "on" : undefined} aria-hidden>
          <path d={STAR} />
        </svg>
      ))}
    </span>
  );
}

/**
 * Hero rating line: Paperboxd readers' average once there is one, else the
 * publisher's number, labelled as not ours. Nothing at all when neither exists.
 */
export function HeroRating({
  social,
  publisherRating,
  publisherRatingsCount,
  className,
}: {
  social: BookSocial;
  publisherRating?: number;
  publisherRatingsCount?: number;
  className?: string;
}) {
  const { rating, ratingsCount } = social.readers;
  const hasOwn = rating != null && ratingsCount > 0;
  const value = hasOwn ? rating : publisherRating;
  const shown = oneDecimal(value);
  if (!shown || value == null) return null;
  const note = hasOwn
    ? `${ratingsCount.toLocaleString()} ${ratingsCount === 1 ? "rating" : "ratings"} on Paperboxd`
    : publisherRatingsCount
    ? `${publisherRatingsCount.toLocaleString()} ratings · Google Books, not Paperboxd`
    : "Publisher rating · Google Books";

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className ?? ""}`}>
      <Stars value={value} />
      <b className="cw-num">{shown}</b>
      <span className="text-[13.5px]">{note}</span>
    </div>
  );
}

/** Our readers' 1–5★ histogram, real counts. Nothing until someone has rated. */
export function RatingBars({ social }: { social: BookSocial }) {
  const { histogram } = social.readers;
  const total = histogram.reduce((a, b) => a + b, 0);
  if (!total) return null;
  return (
    <div className="flex flex-col gap-1.5" aria-label="Paperboxd ratings by star">
      {[...histogram].reverse().map((count, i) => (
        <div key={i} className="flex items-center gap-2.5 text-[12.5px] text-muted-foreground">
          <span className="cw-num w-6">{5 - i}★</span>
          <span className="cw-bar flex-1">
            <i style={{ width: `${Math.round((count / total) * 100)}%` }} />
          </span>
          <span className="cw-num w-8 text-right">{count}</span>
        </div>
      ))}
    </div>
  );
}

function statusLine(f: BookSocialFriend): string {
  if (f.rating) return "★".repeat(f.rating);
  if (f.status === "read") return "Read";
  if (f.status === "reading") return f.currentPage ? `p.${f.currentPage}` : "Reading";
  return "Wants to read";
}

/**
 * The proof strip: faces and a sentence about people the viewer follows, plus
 * shelf counts (finished · reading now · on a TBR). Only non-zero facts show;
 * the whole strip disappears when there is nothing true to say.
 */
export function ProofStrip({ social }: { social: BookSocial }) {
  const sentence = friendsSentence(social);
  const { reads, reading, tbr, tbr30d } = social.readers;
  const facts: string[] = [];
  if (reads > 0) facts.push(`${reads.toLocaleString()} finished`);
  if (reading > 0) facts.push(`${reading.toLocaleString()} reading now`);
  if (tbr > 0) facts.push(`${tbr.toLocaleString()} want to read`);
  if (!sentence && !facts.length) return null;
  const faces = social.friends.slice(0, 3);

  return (
    <div className="cw-proof">
      {faces.length > 0 && (
        <span className="cw-av-stack">
          {faces.map((f) => (
            <Link key={f.userId} href={`/u/${f.username}`} className="rounded-full" title={`${f.name} · ${statusLine(f)}`}>
              <Avatar src={f.avatarUrl} name={f.name} />
            </Link>
          ))}
        </span>
      )}
      {sentence && <span className="text-[13.5px]">{sentence}</span>}
      {facts.length > 0 && (
        <span className={`text-[13.5px] text-muted-foreground ${sentence ? "sm:ml-auto" : ""}`}>
          {facts.join(" · ")}
          {tbr30d >= 3 ? ` · ${tbr30d} added this month` : ""}
        </span>
      )}
    </div>
  );
}

/** "On lists": public lists this book appears in. Hidden when there are none. */
export function BookLists({ social, loaded }: { social: BookSocial; loaded: boolean }) {
  if (loaded && social.lists.length === 0) return null;
  return (
    <section className="flex flex-col gap-4">
      <h2 className="cw-h2">On lists</h2>
      <div className="grid gap-[18px] sm:grid-cols-3">
        {!loaded
          ? [0, 1, 2].map((i) => <div key={i} className="cw-sk aspect-[4/3] rounded-[18px]" />)
          : social.lists.map((l) => (
              <Link key={l.id} href={`/u/${l.username}/lists/${l.id}`} className="min-w-0">
                <span className="cw-collage">
                  {l.coverUrls.slice(0, 4).map((c, i) => (
                    <Cover key={i} src={c} title={l.title} alt="" sizes="96px" />
                  ))}
                </span>
                <div className="cw-cap">
                  <b>{l.title}</b>
                  <span>
                    {l.ownerName} · {l.bookCount} {l.bookCount === 1 ? "book" : "books"}
                    {l.saveCount > 0 ? ` · saved ${l.saveCount}×` : ""}
                  </span>
                </div>
              </Link>
            ))}
      </div>
    </section>
  );
}
