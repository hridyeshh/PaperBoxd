"use client";

import * as React from "react";
import { fallbackColour } from "@/components/ui/shared/cover";

export type CoverTint = { bg: string; fg: string };

const INK = "#111110";
const PAPER = "#F6F6F4";

/** Ink or paper text, whichever reads better on `rgb`. */
function textOn([r, g, b]: number[]): string {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  // Contrast against ink (L≈0.006) vs paper (L≈0.92); pick the larger.
  return (L + 0.05) / 0.056 >= 0.97 / (L + 0.05) ? INK : PAPER;
}

function hexToRgb(hex: string): number[] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Average colour of a cover, weighted toward saturated pixels so a cover with
 * a white border still tints by its artwork. Throws if the canvas is tainted.
 */
function sampleCover(img: HTMLImageElement): number[] {
  const size = 24;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no 2d context");
  ctx.drawImage(img, 0, 0, size, size);
  const px = ctx.getImageData(0, 0, size, size).data;
  let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i < px.length; i += 4) {
    const max = Math.max(px[i], px[i + 1], px[i + 2]);
    const min = Math.min(px[i], px[i + 1], px[i + 2]);
    const wt = 0.15 + (max - min) / 255;
    r += px[i] * wt; g += px[i + 1] * wt; b += px[i + 2] * wt; w += wt;
  }
  return [Math.round(r / w), Math.round(g / w), Math.round(b / w)];
}

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * The header colour for a book page: sampled from the cover, else the same
 * stable colour <Cover> uses for its typeset fallback. `null` until known, so
 * the header can start neutral and fade in.
 *
 * ponytail: tries the cover host directly (isbndb and Open Library send CORS),
 * then Next's same-origin image proxy (Google Books doesn't), then the hash
 * colour. A server-side palette on the book record would skip all of this.
 */
export function useCoverTint(src: string, title: string): CoverTint | null {
  const [tint, setTint] = React.useState<CoverTint | null>(null);

  React.useEffect(() => {
    if (!title) return; // no book yet
    let live = true;
    const fallback = () => {
      const bg = fallbackColour(title);
      return { bg, fg: textOn(hexToRgb(bg)) };
    };
    if (!src) {
      setTint(fallback());
      return;
    }
    const proxied = `/_next/image?url=${encodeURIComponent(src)}&w=32&q=50`;
    load(src)
      .then(sampleCover)
      .catch(() => load(proxied).then(sampleCover))
      .then((rgb) => live && setTint({ bg: `rgb(${rgb.join(" ")})`, fg: textOn(rgb) }))
      .catch(() => live && setTint(fallback()));
    return () => {
      live = false;
    };
  }, [src, title]);

  return tint;
}
