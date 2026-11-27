"use client";

import * as React from "react";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import { Check, Search, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/providers/auth-provider";
import { toast } from "sonner";
import { track } from "@/lib/analytics";
import { Spinner } from "@/components/ui/shared/spinner";
import { Cover } from "@/components/ui/shared/cover";
import { Avatar } from "@/components/ui/book/social-proof";
import { PaperboxdLogo } from "@/components/ui/brand/paperboxd-logo";

/**
 * Onboarding (canvas project/Onboarding.dc.html): handle → genres → books you
 * love → readers to follow → first recommendation. Ink on paper, one column,
 * the step's action pinned to a bar at the bottom.
 */

// ── Genres ────────────────────────────────────────────────────────────────────

const GENRES = [
  { id: "fiction", label: "Fiction" },
  { id: "mystery", label: "Mystery" },
  { id: "thriller", label: "Thriller" },
  { id: "romance", label: "Romance" },
  { id: "science-fiction", label: "Sci-Fi" },
  { id: "fantasy", label: "Fantasy" },
  { id: "horror", label: "Horror" },
  { id: "historical", label: "Historical" },
  { id: "biography", label: "Biography" },
  { id: "self-help", label: "Self-Help" },
  { id: "business", label: "Business" },
  { id: "non-fiction", label: "Non-Fiction" },
  { id: "young-adult", label: "Young Adult" },
  { id: "classics", label: "Classics" },
  { id: "poetry", label: "Poetry" },
];

const MAX_PICKS = 4; // Top 4 — same cap as favourites on the profile

// ── Types ─────────────────────────────────────────────────────────────────────

type Step = "username" | "genres" | "books" | "readers" | "aha-loading" | "aha-reveal";
const SETUP_STEPS: Step[] = ["username", "genres", "books", "readers"];

type AhaBook = {
  id: string;
  title: string;
  author: string;
  cover: string;
};

type SuggestedReader = {
  id: string;
  username: string;
  name?: string;
  avatar_url?: string;
  books_read_count: number;
  reason: string;
};

// Search results come back in Google-volumes shape from /api/books/search.
type SearchItem = {
  id: string;
  volumeInfo?: {
    title?: string;
    authors?: string[];
    imageLinks?: Record<string, string | undefined>;
  };
};

function searchItemToBook(item: SearchItem): AhaBook | null {
  const title = item.volumeInfo?.title ?? "";
  const links = item.volumeInfo?.imageLinks ?? {};
  const cover = links.thumbnail ?? links.smallThumbnail ?? links.medium ?? "";
  if (!item.id || !title) return null;
  return { id: item.id, title, author: item.volumeInfo?.authors?.[0] ?? "", cover };
}

// ── Chrome ────────────────────────────────────────────────────────────────────

function TopBar({ step }: { step: Step }) {
  const at = SETUP_STEPS.indexOf(step); // -1 once setup is done
  return (
    <div className="cw-wrap">
      <div className="flex h-16 items-center gap-4">
        <PaperboxdLogo />
        <div className="cw-ob-steps" aria-hidden>
          {SETUP_STEPS.map((_, k) => (
            <i key={k}>
              <b style={{ transform: `scaleX(${at < 0 || k < at ? 1 : k === at ? 0.5 : 0})` }} />
            </i>
          ))}
        </div>
        <span className="cw-label shrink-0">
          {at >= 0 ? `Step ${at + 1} of ${SETUP_STEPS.length}` : step === "aha-reveal" ? "Done" : "Almost done"}
        </span>
      </div>
    </div>
  );
}

function StepShell({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <motion.div
      key={id}
      initial={{ opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -18 }}
      transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
      className="flex flex-col gap-7"
    >
      {children}
    </motion.div>
  );
}

function Head({ label, title, lead }: { label?: string; title: string; lead?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      {label && <p className="cw-label">{label}</p>}
      <h1 className="cw-h1">{title}</h1>
      {lead && <p className="cw-lead">{lead}</p>}
    </div>
  );
}

/** The step's action: right under the content, sticking to the bottom once the step is taller than the screen. */
function Foot({ note, children }: { note: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="cw-ob-foot">
      <div className="flex h-[76px] items-center justify-between gap-4">
        <span className="min-w-0 truncate text-sm text-muted-foreground" aria-live="polite">{note}</span>
        <div className="flex shrink-0 items-center gap-2">{children}</div>
      </div>
    </div>
  );
}

// ── Step: Username ─────────────────────────────────────────────────────────────

function UsernameStep({
  onNext,
}: {
  onNext: (username: string) => void;
}) {
  const { user, refreshUser } = useAuth();
  // Prefilled, and always shown: Google sign-ups arrive with a handle made from
  // their email and their Google name, so this is where they get to choose.
  const current = user?.username ?? "";
  const [value, setValue] = React.useState(current);
  const [name, setName] = React.useState(user?.name ?? "");
  const [status, setStatus] = React.useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const validate = (v: string) =>
    /^[a-z0-9_-]{3,50}$/.test(v);

  React.useEffect(() => {
    if (!value) { setStatus("idle"); return; }
    if (!validate(value)) { setStatus("invalid"); return; }
    if (value === current) { setStatus("available"); return; } // already yours
    setStatus("checking");
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/users/check-username?username=${encodeURIComponent(value)}`
        );
        const data = await res.json();
        setStatus(data.available ? "available" : "taken");
      } catch {
        setStatus("idle");
      }
    }, 500);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [value, current]);

  const ready = status === "available" && name.trim().length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/users/set-username", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: value, name: name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to set username");
      await new Promise<void>((resolve) => { refreshUser(); setTimeout(resolve, 300); });
      onNext(data.username || value);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to set username");
    } finally {
      setIsSubmitting(false);
    }
  };

  const hint =
    status === "taken" ? <span className="text-destructive">Already taken. Try another.</span>
    : status === "available" ? <span className="inline-flex items-center gap-1.5 text-foreground"><Check className="h-3.5 w-3.5" aria-hidden /> Available</span>
    : status === "checking" ? <span className="inline-flex items-center gap-1.5"><Spinner className="h-3.5 w-3.5" /> Checking…</span>
    : <span>3–50 characters: lowercase letters, numbers, _ or -</span>;

  return (
    <StepShell id="username">
      <Head title="Your name and handle." lead="It’s how friends find you and how your wall is shared." />
      <form id="ob-username" onSubmit={handleSubmit} className="flex flex-col gap-2">
        <label htmlFor="ob-name" className="text-sm font-medium">Name</label>
        <div className="cw-handle mb-3">
          <input
            id="ob-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            maxLength={100}
            disabled={isSubmitting}
            autoFocus
            autoComplete="name"
            className="pl-4"
          />
        </div>
        <label htmlFor="username" className="text-sm font-medium">Username</label>
        <div className="cw-handle">
          <span aria-hidden>paperboxd.in/u/</span>
          <input
            id="username"
            value={value}
            onChange={(e) => setValue(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))}
            placeholder="yourhandle"
            maxLength={50}
            disabled={isSubmitting}
            autoComplete="off"
            aria-describedby="username-hint"
            aria-invalid={status === "taken" || status === "invalid"}
          />
        </div>
        <p id="username-hint" className="text-[13px] text-muted-foreground" aria-live="polite">{hint}</p>
      </form>
      <div className="cw-card flex items-center gap-3.5 p-4">
        <Avatar src={null} name={name || value || "you"} className="cw-av-md" />
        <div className="flex min-w-0 flex-col">
          <b className="cw-h3 truncate">{name.trim() || "Your name"}</b>
          <span className="truncate text-sm text-muted-foreground">@{value || "yourhandle"}</span>
        </div>
      </div>
      <Foot note={ready ? "Looks good." : "This is how others find and follow you."}>
        <button type="submit" form="ob-username" disabled={!ready || isSubmitting} className="cw-btn cw-btn-ink disabled:opacity-40">
          {isSubmitting && <Spinner />}
          {isSubmitting ? "Setting up…" : "Continue"}
        </button>
      </Foot>
    </StepShell>
  );
}

// ── Step: Genres ──────────────────────────────────────────────────────────────

function GenresStep({
  onNext,
  selected,
  setSelected,
}: {
  onNext: () => void;
  selected: string[];
  setSelected: React.Dispatch<React.SetStateAction<string[]>>;
}) {
  const toggle = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]
    );
  };

  return (
    <StepShell id="genres">
      <Head title="What do you usually read?" lead="Pick three or more. We use them to find books you’ll actually read." />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Genres">
        {GENRES.map((g) => (
          <button key={g.id} type="button" onClick={() => toggle(g.id)} aria-pressed={selected.includes(g.id)} className="cw-chip">
            {g.label}
          </button>
        ))}
      </div>
      <Foot note={`${selected.length} picked · 3 or more`}>
        <button type="button" onClick={onNext} disabled={selected.length < 3} className="cw-btn cw-btn-ink disabled:opacity-40">
          Continue
        </button>
      </Foot>
    </StepShell>
  );
}

// ── Step: Books you love ──────────────────────────────────────────────────────
//
// Up to four books the reader already loves. Each pick becomes a favourite
// (Top 4 on the profile) and a `read` shelf entry, which is the signal the
// recommendation engine actually ranks on — so the aha reveal that follows is
// personal, not just genre-flavoured.

function BooksStep({
  suggestions,
  loadingSuggestions,
  picks,
  setPicks,
  onNext,
  onImport,
}: {
  suggestions: AhaBook[];
  loadingSuggestions: boolean;
  picks: AhaBook[];
  setPicks: React.Dispatch<React.SetStateAction<AhaBook[]>>;
  onNext: () => void;
  onImport: (file: File) => void;
}) {
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<AhaBook[]>([]);
  const [searching, setSearching] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  // Debounced search; the newest request wins.
  React.useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/books/search?q=${encodeURIComponent(q)}&maxResults=8`);
        const data = await res.json();
        if (cancelled) return;
        const items: SearchItem[] = data.items ?? [];
        setResults(items.map(searchItemToBook).filter((b): b is AhaBook => !!b));
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query]);

  const isPicked = (id: string) => picks.some((p) => p.id === id);
  const toggle = (book: AhaBook) => {
    setPicks((prev) => {
      if (prev.some((p) => p.id === book.id)) return prev.filter((p) => p.id !== book.id);
      if (prev.length >= MAX_PICKS) {
        toast.message(`That's your top ${MAX_PICKS} — remove one to swap.`);
        return prev;
      }
      track("onboarding_book_selected", { title: book.title, source: query ? "search" : "suggested" });
      return [...prev, book];
    });
    setQuery("");
  };

  const grid = query.trim().length >= 2 ? results : suggestions;

  return (
    <StepShell id="books">
      <Head title="Books you love." lead={`Pick up to ${MAX_PICKS}. They become your Top 4 and teach us your taste.`} />

      {/* Picks tray: the Top 4 as it will read on your profile */}
      <div className="flex gap-2.5" aria-label="Your picks">
        {Array.from({ length: MAX_PICKS }).map((_, i) => {
          const b = picks[i];
          return b ? (
            <button key={b.id} type="button" onClick={() => toggle(b)} aria-label={`Remove ${b.title}`} className="cw-slot !w-[56px] cw-fadeUp">
              <Cover src={b.cover} title={b.title} sizes="56px" alt="" />
            </button>
          ) : (
            <span key={`empty-${i}`} className="cw-slot !w-[56px]" aria-hidden>{i + 1}</span>
          );
        })}
      </div>

      <label className="relative block">
        <span className="sr-only">Search a title or author</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a title or author" className="cw-in !pl-11" />
        {searching && <Spinner className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground" />}
      </label>

      <div className="cw-picks6">
        {loadingSuggestions && grid.length === 0
          ? Array.from({ length: 12 }).map((_, i) => <span key={i} className="pb-cover cw-sk !shadow-none" aria-hidden />)
          : grid.slice(0, 12).map((b) => {
              const on = isPicked(b.id);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => toggle(b)}
                  aria-pressed={on}
                  aria-label={`${on ? "Remove" : "Pick"} ${b.title}${b.author ? ` by ${b.author}` : ""}`}
                  title={`${b.title}${b.author ? ` — ${b.author}` : ""}`}
                  className={cn("cw-tile", on && "is-picked")}
                >
                  <Cover src={b.cover} title={b.title} author={b.author} sizes="120px" alt="" />
                  {on && <span className="cw-tick"><Check className="h-4 w-4" aria-hidden /></span>}
                </button>
              );
            })}
      </div>
      {!loadingSuggestions && grid.length === 0 && query.trim().length >= 2 && !searching && (
        <p className="text-sm text-muted-foreground">Nothing found for “{query.trim()}”.</p>
      )}

      {/* Goodreads import — secondary path, same step */}
      <div className="cw-panel flex flex-wrap items-center gap-4 px-5 py-4">
        <Upload className="h-6 w-6 shrink-0" aria-hidden />
        <div className="min-w-[200px] flex-1">
          <b className="text-[15px] font-semibold">Coming from Goodreads?</b>
          <p className="text-sm text-muted-foreground">Upload your library export (CSV). It imports in the background while you carry on.</p>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImport(f);
          }}
        />
        <button type="button" onClick={() => fileRef.current?.click()} className="cw-btn cw-btn-line">Upload CSV</button>
      </div>

      <Foot note={`${picks.length} of ${MAX_PICKS} picked`}>
        <button type="button" onClick={onNext} className="cw-btn cw-btn-ink">
          {picks.length > 0 ? "Continue" : "Skip for now"}
        </button>
      </Foot>
    </StepShell>
  );
}

// ── Step: Readers to follow ───────────────────────────────────────────────────
//
// The feed is empty until you follow someone. Suggestions come from
// /users/suggested with a server-authored reason so the same explanation
// shows on every platform.

function ReadersStep({
  readers,
  loading,
  followed,
  onFollow,
  onNext,
}: {
  readers: SuggestedReader[];
  loading: boolean;
  followed: Set<string>;
  onFollow: (r: SuggestedReader) => void;
  onNext: () => void;
}) {
  return (
    <StepShell id="readers">
      <Head title="Readers to follow." lead="Your home fills up with what they read, finish and write." />
      <div className="flex flex-col gap-2.5">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <span key={i} className="cw-sk h-[72px] rounded-[18px]" aria-hidden />)
        ) : readers.length === 0 ? (
          <p className="cw-panel px-5 py-6 text-sm text-muted-foreground">
            You’re early — no readers to suggest yet. You can find people from search any time.
          </p>
        ) : (
          readers.map((r) => {
            const done = followed.has(r.username);
            const name = r.name || r.username;
            return (
              <div key={r.id} className="cw-card flex items-center gap-3.5 px-4 py-3.5">
                <Avatar src={r.avatar_url} name={name} className="cw-av-md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold">{name}</p>
                  <p className="truncate text-[13px] text-muted-foreground">
                    {r.reason}
                    {r.books_read_count > 0 ? ` · ${r.books_read_count} read` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={done}
                  onClick={() => onFollow(r)}
                  className={cn("cw-btn cw-btn-sm shrink-0", done ? "cw-btn-soft text-muted-foreground" : "cw-btn-ink")}
                >
                  {done ? <><Check className="h-3.5 w-3.5" aria-hidden /> Following</> : "Follow"}
                </button>
              </div>
            );
          })
        )}
      </div>
      <Foot note={followed.size > 0 ? `Following ${followed.size}` : "You can follow people any time."}>
        <button type="button" onClick={onNext} className="cw-btn cw-btn-ink">
          {followed.size > 0 ? "Continue" : "Skip for now"}
        </button>
      </Foot>
    </StepShell>
  );
}

// ── Step: Aha Loading ─────────────────────────────────────────────────────────

function AhaLoadingStep({ covers }: { covers: AhaBook[] }) {
  const messages = ["Mapping your taste…", "Searching the catalogue…", "Weighing your picks…", "Almost there…"];
  const [msgIdx, setMsgIdx] = React.useState(0);

  React.useEffect(() => {
    const t = setInterval(() => {
      setMsgIdx((i) => (i + 1) % messages.length);
    }, 1100);
    return () => clearInterval(t);
  }, [messages.length]);

  return (
    <StepShell id="aha-loading">
      <Head label="Setting up" title="Finding your first book…" lead={<span aria-live="polite">{messages[msgIdx]}</span>} />
      {covers.length > 0 ? (
        <div className="cw-build" aria-hidden>
          {covers.slice(0, 12).map((b, i) => (
            <span key={b.id} style={{ animationDelay: `${i * 90}ms` }}>
              <Cover src={b.cover} title={b.title} sizes="120px" alt="" />
            </span>
          ))}
        </div>
      ) : (
        <Spinner className="h-6 w-6 text-muted-foreground" label="Loading" />
      )}
    </StepShell>
  );
}

// ── Step: Aha Reveal ──────────────────────────────────────────────────────────

function AhaRevealStep({
  book,
  onAddToShelf,
  onShowAnother,
  onSkip,
  isAdding,
}: {
  book: AhaBook;
  onAddToShelf: () => void;
  onShowAnother: () => void;
  onSkip: () => void;
  isAdding: boolean;
}) {
  return (
    <StepShell id="aha-reveal">
      <Head label="Your first recommendation" title="We think you’ll love this." />
      <div className="flex flex-wrap items-end gap-7">
        <AnimatePresence mode="wait">
          <motion.span
            key={book.id}
            initial={{ opacity: 0, y: 16, rotate: -4 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            exit={{ opacity: 0, y: -8, rotate: 3 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            className="block w-[170px] shrink-0"
          >
            <Cover src={book.cover} title={book.title} author={book.author} sizes="170px" />
          </motion.span>
        </AnimatePresence>
        <div className="flex min-w-[200px] flex-1 flex-col gap-1 pb-1">
          <h2 className="cw-h2">{book.title}</h2>
          {book.author && <p className="text-[15px] text-muted-foreground">{book.author}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onAddToShelf} disabled={isAdding} className="cw-btn cw-btn-ink cw-btn-lg disabled:opacity-50">
          {isAdding && <Spinner />}
          {isAdding ? "Adding…" : "Save to my shelves"}
        </button>
        <button type="button" onClick={onShowAnother} className="cw-btn cw-btn-line cw-btn-lg">Show me another</button>
        <button type="button" onClick={onSkip} className="cw-btn cw-btn-lg text-muted-foreground hover:text-foreground">Skip to home</button>
      </div>
    </StepShell>
  );
}

// ── Main Flow ─────────────────────────────────────────────────────────────────

interface OnboardingFlowProps {
  onComplete: () => void;
}

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const { user } = useAuth();
  const [step, setStep] = React.useState<Step>("username");
  const [username, setUsername] = React.useState(user?.username || "");
  const [genres, setGenres] = React.useState<string[]>([]);
  const [suggestions, setSuggestions] = React.useState<AhaBook[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = React.useState(false);
  const [picks, setPicks] = React.useState<AhaBook[]>([]);
  const [readers, setReaders] = React.useState<SuggestedReader[]>([]);
  const [loadingReaders, setLoadingReaders] = React.useState(false);
  const [followed, setFollowed] = React.useState<Set<string>>(new Set());
  const [ahaBook, setAhaBook] = React.useState<AhaBook | null>(null);
  const [ahaPool, setAhaPool] = React.useState<AhaBook[]>([]);
  const [ahaIdx, setAhaIdx] = React.useState(0);
  const [isAdding, setIsAdding] = React.useState(false);
  const startedAt = React.useRef(Date.now());

  React.useEffect(() => {
    track("onboarding_started", { entry_step: "username" });
  }, []);

  const finish = React.useCallback(
    (extra: Record<string, unknown> = {}) => {
      track("onboarding_completed", {
        books_selected: picks.length,
        people_followed: followed.size,
        genres: genres.length,
        seconds: Math.round((Date.now() - startedAt.current) / 1000),
        ...extra,
      });
      onComplete();
    },
    [picks.length, followed.size, genres.length, onComplete]
  );

  const handleUsernameNext = (uname: string) => {
    setUsername(uname);
    setStep("genres");
  };

  // Genres are saved as soon as they're chosen so (a) the picker suggestions
  // and every later recommendation call are genre-aware, and (b) a reader
  // who bails after this step is still onboarded rather than bounced back.
  const handleGenresNext = async () => {
    setStep("books");
    setLoadingSuggestions(true);
    try {
      await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ genres, authors: [] }),
      });
      const fd = new FormData();
      fd.append("genres", JSON.stringify(genres));
      fd.append("limit", "12");
      const res = await fetch("/api/onboarding/aha", { method: "POST", body: fd });
      const data = await res.json();
      setSuggestions((data.books || []).filter((b: AhaBook) => b.cover && b.title));
    } catch {
      setSuggestions([]);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  // Goodreads import from the books step: kicks off in the background, the
  // reader keeps going. The picks step still works either way.
  const handleImport = (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    toast.message("Importing your Goodreads library…");
    fetch("/api/import/goodreads", { method: "POST", body: fd })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) {
          toast.error(d.error || "Import failed — you can retry from your profile");
          return;
        }
        // Never report a partial import as a clean success: a 500-book library
        // that lands 40 used to say "Imported 40 books" and nothing else.
        const notes: string[] = [];
        if (d.failed > 0) {
          notes.push(
            d.rateLimited
              ? `${d.failed} hit a rate limit — retry from your profile`
              : `${d.failed} couldn't be saved — retry from your profile`,
          );
        }
        if (d.notFound > 0) notes.push(`${d.notFound} aren't on Paperboxd yet`);
        if (d.truncated) notes.push(`only the first ${d.processed} of ${d.total} rows were read`);

        if (d.imported > 0) {
          toast.success(`Imported ${d.imported} ${d.imported === 1 ? "book" : "books"} from Goodreads`, {
            description: notes.length ? notes.join(" · ") : undefined,
            duration: notes.length ? 8000 : 4000,
          });
        } else {
          toast.error("Nothing could be imported", {
            description: notes.length ? notes.join(" · ") : "Your CSV had no rows we could match.",
            duration: 8000,
          });
        }
      })
      .catch(() => toast.error("Import failed — you can retry from your profile"));
  };

  // Persist picks: favourite (Top 4) + read shelf entry. Fire all in parallel;
  // a failure on one book must not block the rest or the flow.
  const handleBooksNext = async () => {
    setStep("readers");
    setLoadingReaders(true);
    // display_order = pick order, so the Top 4 reads in the order they chose.
    const save = picks.map(async (b, i) => {
      const post = (payload: Record<string, unknown>) =>
        fetch(`/api/users/${encodeURIComponent(username)}/books`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bookId: b.id, ...payload }),
        }).catch(() => {});
      await post({ type: "bookshelf", status: "read" });
      await post({ type: "favorite", displayOrder: i + 1 });
    });
    const load = fetch("/api/onboarding/suggested-readers?limit=6")
      .then((r) => r.json())
      .then((d) => setReaders(d.users ?? []))
      .catch(() => setReaders([]));
    await Promise.all([...save, load]);
    setLoadingReaders(false);
  };

  const handleFollow = async (r: SuggestedReader) => {
    setFollowed((prev) => new Set(prev).add(r.username));
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(r.username)}/follow`, { method: "POST" });
      if (!res.ok) throw new Error();
      track("onboarding_reader_followed", { username: r.username, reason: r.reason });
    } catch {
      setFollowed((prev) => {
        const next = new Set(prev);
        next.delete(r.username);
        return next;
      });
      toast.error(`Couldn't follow ${r.name || r.username}`);
    }
  };

  const handleReadersNext = async () => {
    setStep("aha-loading");
    try {
      const fd = new FormData();
      fd.append("genres", JSON.stringify(genres));
      const res = await fetch("/api/onboarding/aha", { method: "POST", body: fd });
      const data = await res.json();
      const pickedIds = new Set(picks.map((p) => p.id));
      const books: AhaBook[] = (data.books || []).filter(
        (b: AhaBook) => b.cover && b.title && !pickedIds.has(b.id)
      );
      if (books.length > 0) {
        setAhaPool(books);
        setAhaBook(books[0]);
        setAhaIdx(0);
        setStep("aha-reveal");
      } else {
        finish({ aha: "none" });
      }
    } catch {
      toast.error("Something went wrong. Taking you home.");
      finish({ aha: "error" });
    }
  };

  const handleAddToShelf = async () => {
    if (!ahaBook) return;
    setIsAdding(true);
    try {
      const res = await fetch(
        `/api/users/${encodeURIComponent(username)}/books`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bookId: ahaBook.id, type: "tbr" }),
        }
      );
      if (res.ok) {
        toast.success("Added to your shelves!");
      }
    } catch {
      // Silent fail — don't block navigation
    } finally {
      setIsAdding(false);
      finish({ aha: "saved" });
    }
  };

  const handleShowAnother = () => {
    if (ahaPool.length === 0) { finish({ aha: "none" }); return; }
    const next = (ahaIdx + 1) % ahaPool.length;
    setAhaIdx(next);
    setAhaBook(ahaPool[next]);
  };

  return (
    <MotionConfig reducedMotion="user">
      <main className="fixed inset-0 overflow-y-auto bg-background text-foreground">
        <TopBar step={step} />
        <div className="cw-wrap">
          {/* Short steps sit in the middle of the screen, not under a far-off button bar. */}
          <div className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-[760px] flex-col justify-center pt-6 pb-10">
            <AnimatePresence mode="wait">
              {step === "username" && (
                <UsernameStep key="username" onNext={handleUsernameNext} />
              )}
              {step === "genres" && (
                <GenresStep
                  key="genres"
                  onNext={handleGenresNext}
                  selected={genres}
                  setSelected={setGenres}
                />
              )}
              {step === "books" && (
                <BooksStep
                  key="books"
                  suggestions={suggestions}
                  loadingSuggestions={loadingSuggestions}
                  picks={picks}
                  setPicks={setPicks}
                  onNext={handleBooksNext}
                  onImport={handleImport}
                />
              )}
              {step === "readers" && (
                <ReadersStep
                  key="readers"
                  readers={readers}
                  loading={loadingReaders}
                  followed={followed}
                  onFollow={handleFollow}
                  onNext={handleReadersNext}
                />
              )}
              {step === "aha-loading" && (
                <AhaLoadingStep
                  key="aha-loading"
                  covers={[...picks, ...suggestions.filter((b) => !picks.some((p) => p.id === b.id))]}
                />
              )}
              {step === "aha-reveal" && ahaBook && (
                <AhaRevealStep
                  key="aha-reveal"
                  book={ahaBook}
                  onAddToShelf={handleAddToShelf}
                  onShowAnother={handleShowAnother}
                  onSkip={() => finish({ aha: "skipped" })}
                  isAdding={isAdding}
                />
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>
    </MotionConfig>
  );
}
