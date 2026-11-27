"use client";

import * as React from "react";
import Image from "next/image";
import { cn, DEFAULT_COVER } from "@/lib/utils";

// Covers carry the colour in Cover Wall, so a missing cover gets a typeset
// stand-in in a stable colour instead of a grey box.
const FALLBACK_COLOURS = ["#4A3B5C", "#3E5641", "#5B4A6B", "#7A5A3A", "#34506B", "#6B3A3A", "#3A3A52", "#2F4B44"];

export function fallbackColour(title: string) {
  let h = 0;
  for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) | 0;
  return FALLBACK_COLOURS[Math.abs(h) % FALLBACK_COLOURS.length];
}

export interface CoverProps {
  src?: string | null;
  title: string;
  author?: string;
  className?: string;
  alt?: string;
  /** next/image `sizes`; set it to the rendered width. */
  sizes?: string;
}

/** A book cover: 2:3, spine sheen, lifts when a wrapping link/button/.pb-cover-lift is hovered. */
export function Cover({ src, title, author, className, alt, sizes = "150px" }: CoverProps) {
  // Remember which src failed, so a new src gets a fresh try without an effect.
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const showImage = !!src && src !== DEFAULT_COVER && src !== failedSrc;

  return (
    <span className={cn("pb-cover", className)}>
      {showImage ? (
        <Image
          src={src}
          alt={alt ?? `${title} cover`}
          fill
          sizes={sizes}
          unoptimized
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <span className="pb-cover-type" style={{ background: fallbackColour(title) }} role="img" aria-label={alt ?? `${title} cover`}>
          <b>{title}</b>
          {author && <i>{author}</i>}
        </span>
      )}
    </span>
  );
}
