"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { PaperboxdLogo } from "@/components/ui/brand/paperboxd-logo";

// Served from public/auth-covers (copied from openlibrary's -L size) so the wall
// fills on first paint instead of waiting on 32 remote fetches. 9780061935466 was
// dropped: openlibrary only has a 1x1 placeholder for it.
export const AUTH_BOOK_COVERS = [
  "9780439708180", "9780451524935", "9780743273565", "9780141439518", "9780062315007",
  "9780441013593", "9780439023481", "9780345391803", "9781451626650", "9780385490818",
  "9781451673319", "9780062316097", "9780307588371", "9780307454546", "9780316769174",
  "9780060850524", "9780307387899", "9781594631931", "9780375842207", "9780316160179",
  "9780679745587", "9780156027328", "9780307474278", "9781524763138", "9780399590504",
  "9781594483851", "9780618640157", "9780486415871", "9780385737951", "9780439064873",
  "9780439136365",
].map((isbn) => `/auth-covers/${isbn}.jpg`);

function CoverColumn({
  direction,
  speed,
  covers,
}: {
  direction: "up" | "down";
  speed: number;
  covers: readonly string[];
}) {
  const doubled = [...covers, ...covers];
  return (
    <div className="relative min-w-0 flex-1 overflow-hidden">
      <div
        className={direction === "up" ? "animate-auth-scroll-up" : "animate-auth-scroll-down"}
        style={{ animationDuration: `${speed}s` }}
      >
        {doubled.map((src, i) => (
          <div
            key={`${src}-${i}`}
            className="mb-1.5 w-full overflow-hidden rounded-[3px] md:mb-4"
            style={{ aspectRatio: "2/3" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt=""
              className="h-full w-full object-cover"
              loading={i < 8 ? "eager" : "lazy"}
              draggable={false}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

const COL1 = AUTH_BOOK_COVERS.slice(0, 8);
const COL2 = AUTH_BOOK_COVERS.slice(7, 16);
const COL3 = AUTH_BOOK_COVERS.slice(14, 23);
const COL4 = AUTH_BOOK_COVERS.slice(22, 32);

/** Four scrolling cover columns (same as desktop auth left panel). */
export function AuthBookColumns({ className }: { className?: string }) {
  return (
    <div className={cn("absolute inset-0 flex gap-1.5 px-1.5 md:gap-2 md:px-2", className)}>
      <CoverColumn direction="up" speed={50} covers={COL1} />
      <CoverColumn direction="down" speed={68} covers={COL2} />
      <CoverColumn direction="up" speed={42} covers={COL3} />
      <CoverColumn direction="down" speed={58} covers={COL4} />
    </div>
  );
}

/** Compact strip for mobile auth form — same slot as the former video preview. */
export function AuthBookColumnsStrip({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative aspect-[16/10] max-h-[26vh] w-full overflow-hidden rounded-2xl",
        className
      )}
      style={{ background: "#111110" }}
    >
      <div className="absolute left-1/2 top-1/2 h-[150%] w-[150%] -translate-x-1/2 -translate-y-1/2 -rotate-45">
        <div className="flex h-full gap-1 px-1">
          <CoverColumn direction="up" speed={28} covers={COL1} />
          <CoverColumn direction="down" speed={36} covers={COL2} />
          <CoverColumn direction="up" speed={24} covers={COL3} />
          <CoverColumn direction="down" speed={32} covers={COL4} />
        </div>
      </div>
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-10"
        style={{ background: "linear-gradient(to bottom, #111110, transparent)" }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-10"
        style={{ background: "linear-gradient(to top, #111110, transparent)" }}
      />
    </div>
  );
}

/**
 * Desktop auth left panel (canvas project/Auth.dc.html `.wallside`): a tilted
 * wall of drifting covers on near-black, the logo on top, one line at the foot.
 */
export function AuthBookColumnsPanel({ className }: { className?: string }) {
  return (
    <aside className={cn("relative overflow-hidden bg-[#111110]", className)} aria-label="Paperboxd">
      <div className="absolute -inset-x-5 -inset-y-10 flex rotate-[-6deg] scale-[1.08] gap-4" aria-hidden>
        <CoverColumn direction="up" speed={70} covers={COL1} />
        <CoverColumn direction="down" speed={80} covers={COL2} />
        <CoverColumn direction="up" speed={64} covers={COL3} />
        <CoverColumn direction="down" speed={76} covers={COL4} />
      </div>
      {/* Scrim so the logo and the line read over any cover. */}
      <div
        className="pointer-events-none absolute inset-0 z-10"
        style={{ background: "linear-gradient(180deg,rgb(17 17 16/.55),rgb(17 17 16/.05) 30%,rgb(17 17 16/.1) 60%,rgb(17 17 16/.9))" }}
      />
      <Link href="/" className="absolute left-8 top-7 z-20 text-[#F6F6F4]">
        <PaperboxdLogo />
      </Link>
      <p className="cw-h1 absolute inset-x-8 bottom-9 z-20 max-w-[460px] !text-[44px] text-[#F6F6F4]">
        Every book you’ve ever read, in one wall.
      </p>
    </aside>
  );
}
