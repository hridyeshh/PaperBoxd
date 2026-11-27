"use client";

import * as React from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Reading progress on the book page: an ink bar you can drag or click (the
 * knob stays under the pointer), arrow keys, −/+ steppers and a typed page.
 * Local state drives the visuals; the parent hears about it debounced while
 * dragging and immediately on release, so a drag never re-renders the page.
 */
export function ProgressRow({
  pageCount,
  pagesRead,
  onProgressChange,
  xp,
  className,
}: {
  pageCount: number;
  pagesRead: number;
  onProgressChange: (n: number) => void;
  /** XP for finishing; shown after the page count when set. */
  xp?: number;
  className?: string;
}) {
  const [localPages, setLocalPages] = React.useState(pagesRead);
  const [draft, setDraft] = React.useState<string | null>(null);
  const [dragActive, setDragActive] = React.useState(false);
  const barRef = React.useRef<HTMLDivElement>(null);
  const dragging = React.useRef(false);
  const rafId = React.useRef<number | undefined>(undefined);
  const saveTimer = React.useRef<NodeJS.Timeout | undefined>(undefined);

  const pct = pageCount > 0 ? Math.min((localPages / pageCount) * 100, 100) : 0;

  React.useEffect(() => {
    if (!dragActive) setLocalPages(pagesRead);
  }, [pagesRead, dragActive]);

  React.useEffect(() => () => clearTimeout(saveTimer.current), []);

  const clamp = (n: number) => Math.max(0, Math.min(Math.round(n), pageCount));

  const commit = (n: number) => {
    const p = clamp(n);
    setLocalPages(p);
    onProgressChange(p);
  };

  const scheduleSave = (pages: number) => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => onProgressChange(clamp(pages)), 300);
  };

  const absoluteFromClientX = (clientX: number) => {
    if (!barRef.current) return localPages;
    const { left, width } = barRef.current.getBoundingClientRect();
    return clamp(((clientX - left) / width) * pageCount);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = true;
    setDragActive(true);
    const p = absoluteFromClientX(e.clientX);
    setLocalPages(p);
    scheduleSave(p);
  };

  // Position on the bar is the page, so the knob tracks the pointer exactly.
  // (It used to move 1 page per px, which ran ahead on short books and lagged
  // on long ones.) Fine steps live on the arrow keys, −/+ and the typed page.
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    if (rafId.current) cancelAnimationFrame(rafId.current);
    const clientX = e.clientX;
    rafId.current = requestAnimationFrame(() => {
      if (!dragging.current) return;
      const next = absoluteFromClientX(clientX);
      setLocalPages(next);
      scheduleSave(next);
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    if (rafId.current) cancelAnimationFrame(rafId.current);
    clearTimeout(saveTimer.current);
    dragging.current = false;
    commit(absoluteFromClientX(e.clientX));
    setDragActive(false);
  };

  // A cancelled pointer has no trustworthy clientX; the debounced save keeps
  // the last page the drag reached.
  const handlePointerCancel = () => {
    dragging.current = false;
    setDragActive(false);
  };

  const submitDraft = () => {
    if (draft === null) return;
    const n = parseInt(draft, 10);
    setDraft(null);
    if (!isNaN(n) && clamp(n) !== localPages) commit(n);
  };

  return (
    <div className={cn("flex items-center gap-3 max-w-[640px]", className)}>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div
          ref={barRef}
          role="slider"
          aria-label="Pages read"
          aria-valuenow={localPages}
          aria-valuemin={0}
          aria-valuemax={pageCount}
          aria-valuetext={`Page ${localPages} of ${pageCount}`}
          tabIndex={0}
          className={cn(
            "group relative flex h-5 select-none items-center touch-none",
            dragActive ? "cursor-grabbing" : "cursor-pointer",
          )}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onKeyDown={(e) => {
            const step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: 10, ArrowDown: -10 }[e.key];
            if (step) {
              e.preventDefault();
              commit(localPages + step);
            }
          }}
        >
          <div className="cw-bar w-full !h-2">
            <i style={{ width: `${pct}%` }} />
          </div>
          <span
            aria-hidden
            className={cn(
              "pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground shadow-[0_0_0_3px_var(--background)] transition-[width,height,opacity] duration-150",
              dragActive ? "h-[18px] w-[18px] opacity-100" : "h-3.5 w-3.5 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
            )}
            style={{ left: `${pct}%` }}
          />
        </div>
        <span className="text-[13.5px] leading-snug">
          <b className="cw-num font-semibold">
            p.{" "}
            <input
              aria-label="Page you're on"
              inputMode="numeric"
              value={draft ?? String(localPages)}
              onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
              onFocus={(e) => e.currentTarget.select()}
              onBlur={submitDraft}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") {
                  setDraft(null);
                  e.currentTarget.blur();
                }
              }}
              className="w-[4.5ch] rounded-md bg-transparent px-0.5 text-center font-semibold shadow-[inset_0_-1px_0_var(--input)] focus:bg-secondary focus:outline-none"
            />
          </b>{" "}
          <span className="text-muted-foreground">
            of {pageCount}
            {xp ? ` · finish to earn ${xp} XP` : ""}
          </span>
        </span>
      </div>
      <div className="flex gap-1.5">
        <button type="button" onClick={() => commit(localPages - 1)} disabled={localPages <= 0} aria-label="One page back" className="cw-btn cw-btn-soft cw-btn-icon disabled:opacity-40">
          <Minus className="h-4 w-4" />
        </button>
        <button type="button" onClick={() => commit(localPages + 1)} disabled={localPages >= pageCount} aria-label="One page forward" className="cw-btn cw-btn-soft cw-btn-icon disabled:opacity-40">
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
