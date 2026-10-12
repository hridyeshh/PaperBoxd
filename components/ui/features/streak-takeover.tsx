"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";

/**
 * Full-screen streak takeover — the web twin of the iOS/Android
 * CelebrationOverlay streak poster ("Motion & Celebration" design): a sienna
 * slab wipes up, the ink poster reveals beneath it, the day count rolls
 * N-1 → N, then the whole thing wipes out toward the top.
 *
 * Mounted once in the root layout. Fired by celebrateStreakIfFirstLog().
 */

const EVENT = "pb:streak-celebrate";
const DAY_KEY = "pb_celebrated_streak_day";

const INK = "#111111";
const PAPER = "#faf8f4";
const SIENNA = "#b85c38";

/**
 * Celebrates the reader's first log (pages, or a book shelved) of the UTC day.
 * Keyed on the UTC day, like the apps, so repeat logs don't re-fire but a new
 * day, a first-ever log, or a restarted streak all do. The Go log endpoints
 * count the day before they respond, so the /streak read already includes it.
 */
export async function celebrateStreakIfFirstLog(username: string) {
  const today = new Date().toISOString().slice(0, 10); // UTC, matches the server day
  try {
    if (localStorage.getItem(DAY_KEY) === today) return;
  } catch {
    // Storage blocked: still celebrate, just possibly more than once a day.
  }
  const res = await fetch(`/api/users/${encodeURIComponent(username)}/streak`).catch(() => null);
  const data = res?.ok ? await res.json().catch(() => null) : null;
  const days = typeof data?.streak === "number" ? data.streak : 0;
  if (days <= 0) return;
  try {
    localStorage.setItem(DAY_KEY, today);
  } catch {}
  window.dispatchEvent(new CustomEvent<number>(EVENT, { detail: days }));
}

// Timeline (s), mirroring the iOS TakeoverScaffold.
const T = {
  leadIn: 0.32,
  leadOut: 0.38,
  reveal: 0.15,
  content: 0.7, // content entrances are authored relative to this
  wipeOut: 2.96,
  done: 3.52,
};
const EASE_SLAB = [0.74, 0.04, 0.22, 1] as const;

export function StreakTakeover() {
  const [days, setDays] = React.useState<number | null>(null);
  const reduced = useReducedMotion();

  React.useEffect(() => {
    const onCelebrate = (e: Event) => {
      const n = (e as CustomEvent<number>).detail;
      setDays((cur) => cur ?? n); // one at a time
    };
    window.addEventListener(EVENT, onCelebrate);
    return () => window.removeEventListener(EVENT, onCelebrate);
  }, []);

  React.useEffect(() => {
    if (days === null) return;
    const done = window.setTimeout(() => setDays(null), (reduced ? 2.4 : T.done) * 1000);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDays(null);
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(done);
      window.removeEventListener("keydown", onKey);
    };
  }, [days, reduced]);

  if (days === null) return null;

  const c = (d: number) => T.content + d; // design delay → takeover time

  return (
    <motion.div
      key={days}
      role="status"
      aria-live="polite"
      aria-label={`${days} day streak`}
      onClick={() => setDays(null)} // tap to skip
      className="fixed inset-0 z-[200] cursor-pointer select-none overflow-hidden"
      style={{ color: PAPER }}
      initial={reduced ? { opacity: 0 } : { clipPath: "inset(0% 0% 0% 0%)" }}
      animate={
        reduced
          ? { opacity: [0, 1, 1, 0], transition: { duration: 2.4, times: [0, 0.15, 0.85, 1] } }
          : {
              clipPath: "inset(0% 0% 100% 0%)",
              transition: { delay: T.wipeOut, duration: 0.52, ease: [0.78, 0, 0.2, 1] },
            }
      }
    >
      {/* Poster: revealed bottom-up behind the lead slab. */}
      <motion.div
        className="absolute inset-0"
        style={{ background: INK }}
        initial={reduced ? false : { clipPath: "inset(100% 0% 0% 0%)" }}
        animate={{ clipPath: "inset(0% 0% 0% 0%)" }}
        transition={{ delay: T.reveal, duration: 0.46, ease: [0.72, 0.06, 0.2, 1] }}
      >
        <Chrome delay={reduced ? 0 : c(0.38)} footDelay={reduced ? 0 : c(0.7)} />

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.svg
            width="46"
            height="46"
            viewBox="0 0 24 24"
            fill="none"
            stroke={SIENNA}
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            initial={reduced ? false : { opacity: 0, scale: 1.32 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: c(0.36), type: "spring", stiffness: 160, damping: 13 }}
          >
            <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
          </motion.svg>

          {/* Giant number roll: yesterday's count slides up and out, today's in. */}
          <div
            className="mt-1.5 overflow-hidden font-[family-name:var(--font-playfair)] font-semibold leading-none tabular-nums"
            style={{ fontSize: "clamp(120px, 24vw, 200px)", height: "1em", letterSpacing: "-0.02em" }}
          >
            <motion.div
              className="flex flex-col items-center"
              initial={reduced ? false : { y: "0%" }}
              animate={{ y: "-50%" }}
              transition={{ delay: c(0.56), duration: 0.64, ease: [0.85, 0, 0.13, 1] }}
            >
              <span style={{ height: "1em" }}>{days - 1}</span>
              <span style={{ height: "1em" }}>{days}</span>
            </motion.div>
          </div>

          <RuleLabel label="Day streak" delay={reduced ? 0 : c(0.82)} />

          <motion.p
            className="mt-[18px] font-[family-name:var(--font-geist-mono)] text-[9px] uppercase tracking-[0.22em]"
            style={{ color: SIENNA }}
            initial={reduced ? false : { opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: c(0.98), duration: 0.48, ease: [0.22, 0.9, 0.26, 1] }}
          >
            +1 · Streak kept
          </motion.p>
        </div>
      </motion.div>

      {/* Lead slab: rises to cover, then exits through the top. */}
      {!reduced && (
        <motion.div
          className="absolute inset-0"
          style={{ background: SIENNA }}
          initial={{ y: "100%" }}
          animate={{ y: ["100%", "0%", "-100%"] }}
          transition={{
            duration: T.leadIn + T.leadOut,
            times: [0, T.leadIn / (T.leadIn + T.leadOut), 1],
            ease: [EASE_SLAB, EASE_SLAB],
          }}
        />
      )}
    </motion.div>
  );
}

/** Brutalist chrome: grid, inset frame, corner ticks, top row, foot. */
function Chrome({ delay, footDelay }: { delay: number; footDelay: number }) {
  const fade = (d: number) => ({
    initial: { opacity: 0 },
    animate: { opacity: 0.55 },
    transition: { delay: d, duration: 0.42 },
  });
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(to right, ${PAPER}0e 1px, transparent 1px), linear-gradient(to bottom, ${PAPER}0e 1px, transparent 1px)`,
          backgroundSize: "39px 41px",
        }}
      />
      <div className="absolute inset-3 border" style={{ borderColor: `${PAPER}29` }} />
      {(["left-[14px] top-[58px]", "right-[14px] top-[58px]", "left-[14px] bottom-[58px]", "right-[14px] bottom-[58px]"] as const).map(
        (pos) => (
          <span key={pos} className={`absolute ${pos} h-[9px] w-[9px] opacity-60`}>
            <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2" style={{ background: PAPER }} />
            <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2" style={{ background: PAPER }} />
          </span>
        )
      )}
      <motion.div
        {...fade(delay)}
        className="absolute inset-x-[22px] top-[58px] flex justify-between font-[family-name:var(--font-geist-mono)] text-[8px] uppercase tracking-[0.28em]"
      >
        <span>Paperboxd</span>
        <span>Daily log</span>
      </motion.div>
      <motion.div
        {...fade(footDelay)}
        className="absolute inset-x-[22px] bottom-10 font-[family-name:var(--font-geist-mono)] text-[8px] uppercase tracking-[0.25em]"
      >
        Read every day
      </motion.div>
    </div>
  );
}

/** Horizontal rules that draw in from the edges, flanking a mono label. */
function RuleLabel({ label, delay }: { label: string; delay: number }) {
  const rule = (origin: "left" | "right") => (
    <motion.span
      className="h-px flex-1"
      style={{ background: PAPER, originX: origin === "left" ? 0 : 1 }}
      initial={{ scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ delay, duration: 0.52, ease: [0.7, 0, 0.2, 1] }}
    />
  );
  return (
    <div className="mt-3 flex w-[230px] items-center gap-3.5">
      {rule("left")}
      <motion.span
        className="font-[family-name:var(--font-geist-mono)] text-[10px] uppercase tracking-[0.4em]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: delay + 0.04, duration: 0.42 }}
      >
        {label}
      </motion.span>
      {rule("right")}
    </div>
  );
}
