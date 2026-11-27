"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Cover as BookCover } from "@/components/ui/shared/cover";
import { track } from "@/lib/analytics";
import { thoughtPlainText } from "@/lib/thoughts";
import { trackRecClick } from "@/hooks/use-rec-impression";
import { fromLine, readTime } from "@/lib/daily";
import type { DailyAtom } from "@/hooks/use-feed";

/**
 * Paperboxd Daily — the finite editorial package at the top of the signed-in
 * home. The server picks at most five atoms per reader per day; this only
 * draws them. It is deliberately not a rail: a cover story, four smaller
 * pieces, and an end.
 */

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Where an atom opens. Editorial atoms have a page; the rest link out. */
function atomHref(atom: DailyAtom): string {
  if (atom.slug) return `/daily/${encodeURIComponent(atom.slug)}`;
  if (atom.pick) return `/b/${encodeURIComponent(atom.pick.id)}`;
  if (atom.thought) return `/u/${encodeURIComponent(atom.thought.username)}`;
  return "/";
}

function atomKey(atom: DailyAtom): string {
  return atom.slug ?? atom.pick?.id ?? atom.thought?.id ?? atom.kind;
}

// ponytail: "continue" is a per-browser opened set for today, not server read
// state. Move it to the backend when the mobile apps need it to follow the
// reader across devices.
function openedKey(): string {
  return `pb_daily_opened_${new Date().toLocaleDateString("en-CA")}`;
}

function useOpened() {
  const [opened, setOpened] = React.useState<Set<string>>(new Set());
  React.useEffect(() => {
    try {
      setOpened(new Set(JSON.parse(localStorage.getItem(openedKey()) ?? "[]")));
    } catch {
      /* private mode: nothing is remembered, which is fine */
    }
  }, []);
  const markOpened = React.useCallback((key: string) => {
    setOpened((prev) => {
      const next = new Set(prev).add(key);
      try {
        localStorage.setItem(openedKey(), JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);
  return { opened, markOpened };
}

function Eyebrow({ index, label, className }: { index: number; label: string; className?: string }) {
  return (
    <div className={cn("cw-label", className)}>
      {String(index + 1).padStart(2, "0")} · {label}
    </div>
  );
}

function Meta({ atom, done, className }: { atom: DailyAtom; done: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 font-mono text-[10px] tracking-[0.08em]", className)}>
      <span className="truncate">{atom.provenance}</span>
      <span className="shrink-0 inline-flex items-center gap-1">
        {done ? (
          <>
            <Check className="h-3 w-3" aria-hidden /> Read
          </>
        ) : (
          readTime(atom.read_seconds)
        )}
      </span>
    </div>
  );
}

function Cover({ src, title, width }: { src: string; title: string; width: number }) {
  return (
    <span className="shrink-0" style={{ width }}>
      <BookCover src={src} title={title} alt="" sizes={`${width}px`} />
    </span>
  );
}

// ── Cards ─────────────────────────────────────────────────────────────────────

type CardProps = {
  atom: DailyAtom;
  index: number;
  done: boolean;
  onOpen: () => void;
};

/** 01 — the cover story. Inverted so it reads as the page's lead, not a widget. */
function ThinkCard({ atom, index, done, onOpen }: CardProps) {
  return (
    <Link
      href={atomHref(atom)}
      onClick={onOpen}
      className="group flex min-h-[260px] flex-col rounded-[22px] bg-foreground p-6 text-background transition-opacity hover:opacity-95 sm:p-8"
    >
      <Eyebrow index={index} label={atom.eyebrow} className="!text-background/60" />
      <h3
        className={cn(
          "mt-4 text-[28px] font-semibold leading-[1.08] tracking-[-0.03em] text-balance sm:text-[36px]",
        )}
      >
        {atom.title}
      </h3>
      {atom.dek && (
        <p className={cn("mt-3 max-w-xl text-base text-background/70 sm:text-lg")}>{atom.dek}</p>
      )}
      <div className="mt-auto pt-6">
        {atom.books.length > 0 && (
          <p className="text-[13px] text-background/70">
            From <em className={cn("text-background")}>{fromLine(atom.books)}</em>
          </p>
        )}
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-background/15 pt-3">
          <Meta atom={atom} done={done} className="flex-1 text-background/55" />
          <span className="shrink-0 text-sm font-semibold transition-transform group-hover:translate-x-0.5">
            {done ? "Read again →" : "Explore →"}
          </span>
        </div>
      </div>
    </Link>
  );
}

function PickCard({ atom, index, done, onOpen }: CardProps) {
  const b = atom.pick!;
  return (
    <Link
      href={atomHref(atom)}
      onClick={() => {
        trackRecClick(b.id, b.reasonType);
        onOpen();
      }}
      className="group flex flex-col cw-card rounded-[22px] p-5 transition-shadow hover:shadow-[0_0_0_1px_var(--input)]"
    >
      <Eyebrow index={index} label={atom.eyebrow} />
      <div className="mt-4 flex flex-1 gap-4">
        <Cover src={b.cover_url} title={b.title} width={84} />
        <div className="min-w-0 flex flex-col">
          <h3 className={cn("text-xl font-semibold leading-tight text-foreground line-clamp-3")}>
            {b.title}
          </h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{b.authors?.[0]}</p>
          {b.reason && <p className="mt-3 text-[13px] leading-snug text-foreground/80 line-clamp-3">{b.reason}</p>}
          {b.confidence && <p className="mt-1 text-[11px] text-muted-foreground">{b.confidence}</p>}
        </div>
      </div>
      <Meta atom={atom} done={done} className="mt-4 border-t border-border pt-3 text-muted-foreground" />
    </Link>
  );
}

function ThoughtCard({ atom, index, done, onOpen }: CardProps) {
  const t = atom.thought!;
  const text = thoughtPlainText(t.content);
  return (
    <article className="flex flex-col cw-card rounded-[22px] p-5">
      <Eyebrow index={index} label={atom.eyebrow} />
      <Link href={atomHref(atom)} onClick={onOpen} className="group mt-4 flex-1">
        <blockquote
          className={cn(
            "text-[17px] font-medium leading-snug tracking-[-0.01em] text-foreground line-clamp-6 group-hover:text-foreground/80",
          )}
        >
          “{text}”
        </blockquote>
        <p className="mt-3 text-xs text-muted-foreground">
          — {t.name || `@${t.username}`}
        </p>
      </Link>
      {t.book && (
        <Link
          href={`/b/${encodeURIComponent(t.book.slug || t.book.id)}`}
          className="mt-2 text-xs text-muted-foreground hover:text-foreground"
        >
          on <em className={cn("text-foreground")}>{t.book.title}</em>
        </Link>
      )}
      <Meta atom={atom} done={done} className="mt-4 border-t border-border pt-3 text-muted-foreground" />
    </article>
  );
}

function RabbitHoleCard({ atom, index, done, onOpen }: CardProps) {
  const path = atom.books.slice(0, 4);
  return (
    <Link
      href={atomHref(atom)}
      onClick={onOpen}
      className="group flex flex-col cw-card rounded-[22px] p-5 transition-shadow hover:shadow-[0_0_0_1px_var(--input)]"
    >
      <Eyebrow index={index} label={atom.eyebrow} />
      <h3 className={cn("mt-4 text-xl font-semibold leading-tight text-foreground")}>{atom.title}</h3>
      {atom.dek && <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">{atom.dek}</p>}
      <ol className="mt-4 flex flex-1 items-end gap-2" aria-label="The path">
        {path.map((b, i) => (
          <li key={b.id} className="flex items-center gap-2">
            {i > 0 && <span className="text-muted-foreground" aria-hidden>→</span>}
            <Cover src={b.cover_url} title={b.title} width={44} />
            <span className="sr-only">{b.title}</span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
        <Meta atom={atom} done={done} className="flex-1 text-muted-foreground" />
        <span className="shrink-0 text-[13px] font-semibold text-foreground">
          {done ? "Back in →" : "Enter →"}
        </span>
      </div>
    </Link>
  );
}

function PassageCard({ atom, index, done, onOpen }: CardProps) {
  return (
    <Link
      href={atomHref(atom)}
      onClick={onOpen}
      className="group flex flex-col cw-card rounded-[22px] p-5 transition-shadow hover:shadow-[0_0_0_1px_var(--input)]"
    >
      <Eyebrow index={index} label={atom.eyebrow} />
      <blockquote
        className={cn(
          "mt-4 border-l-2 border-foreground/70 pl-3 text-[22px] font-semibold leading-tight tracking-[-0.02em] text-foreground",
        )}
      >
        “{atom.title}”
      </blockquote>
      {atom.dek && <p className="mt-3 text-[13px] leading-snug text-muted-foreground">{atom.dek}</p>}
      {atom.books[0] && (
        <p className="mt-auto pt-3 text-xs text-muted-foreground">
          From <em className={cn("text-foreground")}>{atom.books[0].title}</em>
        </p>
      )}
      <Meta atom={atom} done={done} className="mt-4 border-t border-border pt-3 text-muted-foreground" />
    </Link>
  );
}

const CARDS: Record<DailyAtom["kind"], (p: CardProps) => React.ReactElement | null> = {
  question: ThinkCard,
  idea: ThinkCard,
  pick: PickCard,
  thought: ThoughtCard,
  rabbit_hole: RabbitHoleCard,
  passage: PassageCard,
};

// ── Section ───────────────────────────────────────────────────────────────────

export function DailySection({ atoms, className }: { atoms: DailyAtom[]; className?: string }) {
  const { opened, markOpened } = useOpened();
  // After mount: the server's locale and clock would not match the reader's.
  const [today, setToday] = React.useState("");
  React.useEffect(() => {
    setToday(new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }));
  }, []);
  if (atoms.length === 0) return null;

  const totalMin = Math.max(1, Math.round(atoms.reduce((s, a) => s + a.read_seconds, 0) / 60));
  const allDone = atoms.every((a) => opened.has(atomKey(a)));

  const card = (atom: DailyAtom, index: number) => {
    const Card = CARDS[atom.kind];
    if (!Card) return null;
    const key = atomKey(atom);
    return (
      <Card
        key={key}
        atom={atom}
        index={index}
        done={opened.has(key)}
        onOpen={() => {
          markOpened(key);
          track("daily_opened", { kind: atom.kind, slug: atom.slug ?? null, position: index + 1 });
        }}
      />
    );
  };

  // The cover story leads when there is one; the rest sit beside and below it.
  const [lead, ...rest] = atoms;
  const hasCover = lead.kind === "question" || lead.kind === "idea";

  return (
    <section className={cn("mt-8", className)} aria-labelledby="daily-heading">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="cw-label">
            Paperboxd Daily{today && ` · ${today}`}
          </div>
          <h2 id="daily-heading" className="cw-h2 mt-1">
            Something worth thinking about.
          </h2>
        </div>
        <div className="font-mono text-[10.5px] tracking-[0.12em] text-muted-foreground">
          {atoms.length} {atoms.length === 1 ? "thing" : "things"} · about {totalMin} min
        </div>
      </div>

      {hasCover ? (
        <>
          <div className="grid gap-4 md:grid-cols-[1.7fr_1fr]">
            {card(lead, 0)}
            {rest[0] && card(rest[0], 1)}
          </div>
          {rest.length > 1 && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rest.slice(1).map((a, i) => card(a, i + 2))}
            </div>
          )}
        </>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{atoms.map(card)}</div>
      )}

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {allDone ? "You’ve read today’s Daily. There’s a new one tomorrow." : "That’s all for today."}
      </p>
    </section>
  );
}

// ── Home card ─────────────────────────────────────────────────────────────────

/**
 * The home entry point (canvas Home.dc.html `.daily`): today's lead piece on
 * the one colour block the Cover Wall home allows. The rest of today's pieces
 * open below it via `onMore` until Daily gets its own page.
 */
export function DailyCard({ atoms, expanded, onMore }: { atoms: DailyAtom[]; expanded: boolean; onMore: () => void }) {
  const { opened, markOpened } = useOpened();
  const lead = atoms[0];
  if (!lead) return null;
  const totalMin = Math.max(1, Math.round(atoms.reduce((s, a) => s + a.read_seconds, 0) / 60));
  const cover = lead.books[0] ?? (lead.pick ? { cover_url: lead.pick.cover_url, title: lead.pick.title } : null);
  const done = opened.has(atomKey(lead));
  const title = lead.kind === "passage" ? `“${lead.title}”` : lead.kind === "pick" && lead.pick ? lead.pick.title : lead.title;
  const more = atoms.length - 1;
  return (
    <div className="cw-daily">
      <div className="flex items-center justify-between gap-3">
        <span className="cw-label !text-[#CFC8AE]">Paperboxd Daily · Today</span>
        <span className="cw-pill !bg-white/10 text-[#F3EFE2]">{done ? "Read" : `${totalMin} min`}</span>
      </div>
      <div className="flex items-end gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Link
            href={atomHref(lead)}
            onClick={() => {
              markOpened(atomKey(lead));
              track("daily_opened", { kind: lead.kind, slug: lead.slug ?? null, position: 1 });
            }}
            className="cw-h2 line-clamp-3 text-balance after:absolute after:inset-0 after:rounded-[28px] after:content-['']"
          >
            {title}
          </Link>
          {lead.dek && <p className="line-clamp-2 text-sm text-[#D9D3BD]">{lead.dek}</p>}
        </div>
        {cover && <Cover src={cover.cover_url} title={cover.title} width={56} />}
      </div>
      {more > 0 && (
        <button
          type="button"
          onClick={onMore}
          aria-expanded={expanded}
          className="relative z-10 self-start text-sm font-medium text-[#F3EFE2] underline decoration-white/30 underline-offset-4 hover:decoration-white"
        >
          {expanded ? "Hide today’s pieces" : `${more} more today`}
        </button>
      )}
    </div>
  );
}

// ── Share ─────────────────────────────────────────────────────────────────────

/** Share a Daily atom's page: the OS sheet where there is one, else the clipboard. */
export function DailyShareButton({ atom, className }: { atom: DailyAtom; className?: string }) {
  const share = async () => {
    if (!atom.slug) return;
    const url = `${window.location.origin}/daily/${encodeURIComponent(atom.slug)}`;
    const text = atom.books.length ? `${atom.title} — explored through ${fromLine(atom.books)}. Paperboxd Daily` : `${atom.title} — Paperboxd Daily`;
    track("daily_shared", { kind: atom.kind, slug: atom.slug });
    if (typeof navigator.share === "function") {
      await navigator.share({ title: atom.title, text, url }).catch(() => {/* dismissed */});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy link");
    }
  };
  return (
    <button
      type="button"
      onClick={share}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm hover:border-foreground transition-colors",
        className,
      )}
    >
      <Share2 className="h-3.5 w-3.5" aria-hidden />
      Share
    </button>
  );
}
