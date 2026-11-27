"use client";

// Signed-out landing, Cover Wall. Design: canvas artboard "Landing · /"
// (project/Main.dc.html), except the hero, which follows the Design Directions
// "C · Cover Wall" mock. Hero is the tap-three wall; the match runs locally on
// the curated books' tags (lib/taste-match.ts), no API call. Sections that
// show people or activity use live /api/community data and hide when it's thin.
// Feature panels (diary, friends, streaks…) are product illustrations.

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Download, Flame, Plus } from "lucide-react";
import { Cover } from "@/components/ui/shared/cover";
import { useLandingBooks, type LandingBook } from "@/components/ui/landing/books";
import { LandingNav, LandingFooter } from "@/components/ui/landing/web-chrome";
import { PBW_QS } from "@/components/ui/landing/web-sections";
import { useCommunity, type Community } from "@/hooks/use-community";
import { timeAgo } from "@/lib/activity-transform";
import { tasteMatches } from "@/lib/taste-match";
import { signInWithGoogle } from "@/lib/auth-client";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

// 9 columns × 7 rows: enough to cover a tall viewport once the wall is tilted.
const WALL_TILES = 63;
const AV_BG = ["#E8D5BC", "#CADBC5", "#C5D2E0", "#E2C9D6", "#EADFA6", "#D3CCE8"];
const PHRASES = ["save the books you've read", "show off your taste", "follow your friends", "share your collection", "keep a reading diary"];
const FAQ_EXTRA = ["Is there an app, or is this web only?", "How do streaks work?"];

function Avatar({ src, name, className }: { src?: string | null; name: string; className?: string }) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return (
    <span className={cn("cw-av", className)} style={src ? undefined : { background: AV_BG[Math.abs(h) % AV_BG.length] }}>
      {src ? <Image src={src} alt="" width={44} height={44} unoptimized /> : name.charAt(0).toUpperCase()}
    </span>
  );
}

function SecHead({ label, title, lead }: { label: string; title: React.ReactNode; lead?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-5">
      <div className="flex flex-col gap-2">
        <p className="cw-label">{label}</p>
        <h2 className="cw-h1">{title}</h2>
      </div>
      {lead && <p className="cw-lead max-w-[420px]">{lead}</p>}
    </div>
  );
}

const Stars = ({ n }: { n: number }) => (
  <span className="inline-flex gap-px" aria-label={`${n} of 5 stars`}>
    {[0, 1, 2, 3, 4].map((i) => (
      <svg key={i} viewBox="0 0 24 24" className={cn("size-3.5", i < n ? "fill-foreground" : "fill-surface-3")} aria-hidden="true">
        <path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.3l-5.6 2.9 1.1-6.3L2.9 9.5l6.3-.9z" />
      </svg>
    ))}
  </span>
);

// ── Hero: tap three on the tilted wall ────────────────────────────────────────
// Matches the "C · Cover Wall" landing mock on the Design Directions page
// (claude.ai/artifact/TjZ179ZjQhjBj7kCP8rnw2): a drifting wall tilted -9°, a
// veil over the middle, the pick-three card centred, live activity floating.

function ActivityPop({ a, className }: { a: Community["activity"][number]; className: string }) {
  const name = a.userName || a.username || "A reader";
  return (
    <Link href={`/b/${a.bookSlug}`} className={className}>
      <Avatar src={a.userAvatar} name={name} />
      <span className="min-w-0">
        <b className="font-semibold">{name}</b> {a.action}
        <i className="block truncate">{a.bookTitle}</i>
      </span>
    </Link>
  );
}

function Hero({ books, loading, picks, setPicks, community }: {
  books: LandingBook[];
  loading: boolean;
  picks: LandingBook[];
  setPicks: React.Dispatch<React.SetStateAction<LandingBook[]>>;
  community: Community;
}) {
  const [showing, setShowing] = useState(false);
  const result = showing && picks.length >= 3;
  const matches = useMemo(() => (result ? tasteMatches(picks, books, 4) : []), [result, picks, books]);
  const pickIds = new Set(picks.map((p) => p.id));
  // The curated books repeat to fill the tilted grid; repeats are decoration for screen readers and Tab.
  const tiles = books.length ? Array.from({ length: WALL_TILES }, (_, i) => books[i % books.length]) : [];

  const toggle = (book: LandingBook) =>
    setPicks((p) => (p.some((x) => x.id === book.id) ? p.filter((x) => x.id !== book.id) : [...p.slice(p.length >= 3 ? 1 : 0), book]));
  const reset = () => {
    setPicks([]);
    setShowing(false);
  };

  // Floating proof, real data only: the latest shelving, plus a book several readers shelved this week.
  const recent = community.activity.filter((a) => a.bookTitle && a.bookSlug);
  const hot = community.trendingBooks.find((b) => b.adds7d >= 2 && b.slug);
  const other = recent.find((a) => a.username !== recent[0]?.username);

  const h1 = "text-balance text-[clamp(40px,4.2vw,64px)] font-semibold leading-[1.02] tracking-[-0.05em]";
  const sub = "max-w-[38ch] text-pretty text-[17px] leading-normal text-muted-foreground sm:text-[19px]";
  const card = "flex flex-wrap items-center justify-center gap-2.5 rounded-[20px] bg-card py-2.5 pl-[18px] pr-2.5 shadow-[0_14px_32px_-14px_rgb(0_0_0/.32)]";
  const go = "cw-btn cw-btn-ink ml-1 !h-12 !rounded-xl !px-5 !text-[15px] font-semibold disabled:cursor-default disabled:opacity-50 max-sm:ml-0 max-sm:w-full";
  const pop = "absolute z-10 hidden max-w-[17rem] items-center gap-2.5 rounded-[14px] bg-card px-3.5 py-2.5 text-left text-[13.5px] leading-snug shadow-[0_12px_28px_-12px_rgb(0_0_0/.38)] lg:flex";

  return (
    <section id="top" className="relative isolate flex min-h-[max(640px,min(100svh,960px))] items-center justify-center overflow-hidden px-4 pb-12 pt-28">
      <div className="relative z-10 flex w-full max-w-[820px] flex-col items-center gap-[18px] text-center">
        {result ? (
          <>
            <h1 key="r" className={cn(h1, "cw-fadeUp")}>Your corner of the wall.</h1>
            <p className={cn(sub, "cw-fadeUp")}>The books closest to your three. Tap another cover to swap a pick.</p>
            <div className={cn(card, "cw-fadeUp")}>
              {matches.length ? (
                <>
                  <small className="cw-label mr-1 text-left !leading-tight">Start<br />here</small>
                  {matches.map((m) => (
                    <Link key={m.id} href={m.slug ? `/b/${m.slug}` : "/auth"} className="w-[52px]" aria-label={`${m.title} by ${m.author}`}>
                      <Cover src={m.src} title={m.title} author={m.author} alt="" sizes="52px" />
                    </Link>
                  ))}
                  <Link href="/auth" className={go}>Save my shelf <ArrowRight className="size-4" strokeWidth={2} /></Link>
                </>
              ) : (
                <p className="py-2 pr-2 text-[14px] text-muted-foreground">Nothing on the wall sits near those three yet. Tap another cover to swap one.</p>
              )}
            </div>
            <button type="button" className="cw-link" onClick={reset}>Start over</button>
          </>
        ) : (
          <>
            <h1 className={h1}>Find your next book through people, not algorithms.</h1>
            <p className={sub}>Tap three covers you love. See what sits closest to your taste.</p>
            <div className={card} aria-live="polite">
              <small className="cw-label mr-1 text-left !leading-tight">Your<br />three</small>
              {[0, 1, 2].map((k) => {
                const b = picks[k];
                return b ? (
                  <button key={b.id} type="button" className="cw-slot cw-fadeUp !w-[52px] !shadow-none" onClick={() => toggle(b)} aria-label={`Remove ${b.title}`}>
                    <Cover src={b.src} title={b.title} author={b.author} alt="" sizes="52px" />
                  </button>
                ) : (
                  <span key={`empty-${k}`} className="cw-slot !w-[52px] border-[1.5px] border-dashed border-input text-lg !shadow-none" aria-hidden="true">+</span>
                );
              })}
              <button type="button" className={go} disabled={picks.length < 3} onClick={() => setShowing(true)}>
                Show my matches <ArrowRight className="size-4" strokeWidth={2} />
              </button>
            </div>
          </>
        )}
      </div>

      <div className="cw-wall" role="group" aria-label="Pick three books you love">
        {tiles.map((b, i) => {
          if (loading) return <span key={i} className="cw-tile"><span className="pb-cover cw-sk" /></span>;
          const picked = pickIds.has(b.id);
          const repeat = i >= books.length;
          return (
            <button
              key={`${b.id}-${i}`}
              type="button"
              className={cn("cw-tile", picked && "is-picked")}
              onClick={() => toggle(b)}
              aria-pressed={picked}
              aria-label={`${picked ? "Remove" : "Pick"} ${b.title} by ${b.author}`}
              aria-hidden={repeat || undefined}
              tabIndex={repeat ? -1 : undefined}
            >
              <Cover src={b.src} title={b.title} author={b.author} alt="" sizes="(max-width: 640px) 30vw, (max-width: 1040px) 20vw, 200px" />
              {picked && <span className="cw-tick"><Check className="size-[15px]" strokeWidth={2} /></span>}
            </button>
          );
        })}
      </div>
      <div className="cw-veil" aria-hidden="true" />
      <div className="cw-shield" aria-hidden="true" />

      {recent[0] && <ActivityPop a={recent[0]} className={cn(pop, "right-[4.5%] top-[22%]")} />}
      {hot ? (
        <Link href={`/b/${hot.slug}`} className={cn(pop, "bottom-[12%] left-[4.5%]")}>
          <span className="w-7 flex-none"><Cover src={hot.cover} title={hot.title} sizes="28px" /></span>
          <span className="min-w-0">
            <b className="font-semibold">{hot.adds7d} readers</b> shelved this week
            <i className="block truncate">{hot.title}</i>
          </span>
        </Link>
      ) : (
        other && <ActivityPop a={other} className={cn(pop, "bottom-[12%] left-[4.5%]")} />
      )}
    </section>
  );
}

// ── Lately on Paperboxd (live activity) ───────────────────────────────────────

function River({ activity }: { activity: Community["activity"] }) {
  const items = activity.filter((a) => a.bookCover && a.bookSlug).slice(0, 12);
  if (items.length < 4) return null;
  return (
    <section className="cw-sec !pt-10">
      <div className="cw-wrap">
        <SecHead label="Lately on Paperboxd" title="The shelf is more honest." lead="What readers finish, start and save. Nothing here is staged." />
      </div>
      <div className="cw-marquee">
        <div className="cw-mq-track">
          {[0, 1].map((copy) =>
            items.map((a) => (
              <Link
                key={`${copy}-${a._id}`}
                href={`/b/${a.bookSlug}`}
                aria-hidden={copy === 1 || undefined}
                tabIndex={copy === 1 ? -1 : undefined}
                className="cw-card flex w-[380px] items-start gap-3.5 p-4 max-sm:w-[300px]"
              >
                <span className="w-[58px] flex-none"><Cover src={a.bookCover} title={a.bookTitle ?? ""} sizes="58px" /></span>
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="flex items-center gap-2 text-[13.5px]">
                    <Avatar src={a.userAvatar} name={a.userName || a.username || "?"} className="cw-av-sm" />
                    <span className="truncate"><b className="font-semibold">{a.userName || a.username}</b> {a.action}</span>
                  </span>
                  <span className="line-clamp-2 text-[13.5px] font-semibold">{a.bookTitle}</span>
                  <span className="text-xs text-muted-foreground">{timeAgo(a.timestamp)}</span>
                </span>
              </Link>
            )),
          )}
        </div>
      </div>
    </section>
  );
}

// ── How it works ──────────────────────────────────────────────────────────────

function HowItWorks({ books }: { books: LandingBook[] }) {
  const mini = books.slice(-15);
  const diary = books.find((b) => b.title === "Klara and the Sun") ?? books[0];
  const friends = [
    { name: "Omar", note: "Followed by 4 friends", top: books.filter((b) => b.tags?.includes("scifi")).slice(0, 3) },
    { name: "Leela", note: "Reads what you read, faster", top: books.filter((b) => b.tags?.includes("dark")).slice(0, 3) },
    { name: "Sana", note: "Lent you a book last week", top: books.filter((b) => b.tags?.includes("myth")).slice(0, 3) },
  ];
  const chap = "flex flex-col overflow-hidden rounded-3xl bg-card shadow-[0_0_0_1px_var(--border)] cw-rise";
  const vis = "relative flex h-[300px] items-center justify-center overflow-hidden bg-secondary p-[26px]";

  return (
    <section className="cw-sec !pt-6 scroll-mt-16" id="how">
      <div className="cw-wrap">
        <SecHead label="How it works" title={<>Every book you’ve ever read.<br /><span className="text-muted-foreground">Every book you’ll ever read.</span></>} />
        <div className="grid gap-5 min-[1041px]:grid-cols-3">
          <article className={chap}>
            <div className={vis}>
              <div className="flex w-full flex-col gap-4">
                <div className="flex items-center justify-between"><span className="cw-label">Your wall</span><span className="cw-pill">Finished</span></div>
                <div className="grid grid-cols-5 gap-[9px]">
                  {mini.map((b) => <Cover key={b.id} src={b.src} title={b.title} sizes="60px" />)}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-2 px-[26px] pb-7 pt-6">
              <p className="cw-label">Chapter one</p>
              <h3 className="cw-h2">A wall of everything you’ve read.</h3>
              <p className="cw-body">Track titles from the procrastination wall to finished. Rate them, save them, write about them.</p>
            </div>
          </article>

          <article className={chap}>
            <div className={vis}>
              {diary && (
                <div className="flex w-full max-w-[330px] flex-col gap-3 rounded-2xl bg-card p-[18px] shadow-[var(--shadow-cover)]">
                  <div className="flex items-center gap-4">
                    <span className="w-14 flex-none"><Cover src={diary.src} title={diary.title} sizes="56px" /></span>
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <b className="truncate text-[13.5px] font-semibold">{diary.title}</b>
                      <span className="text-xs text-muted-foreground">p. 212 of 303</span>
                      <div className="cw-bar"><i style={{ width: "70%" }} /></div>
                    </div>
                  </div>
                  <p className="text-[13.5px] text-ink-2">Read the last chapter twice. Whole evening lost, happily.</p>
                  <div className="flex items-center justify-between"><Stars n={4} /><span className="text-xs text-muted-foreground">Tue · 7:42 pm</span></div>
                </div>
              )}
            </div>
            <div className="flex flex-col gap-2 px-[26px] pb-7 pt-6">
              <p className="cw-label">Chapter two</p>
              <h3 className="cw-h2">Memories, not metadata.</h3>
              <p className="cw-body">Pages logged, a line written when you feel like it, half-finished books forgiven. Paperboxd remembers the reading, not just the books.</p>
            </div>
          </article>

          <article className={chap}>
            <div className={vis}>
              <div className="flex w-full flex-col items-center gap-2">
                {friends.map((f) => (
                  <div key={f.name} className="flex w-full max-w-[340px] items-center gap-3 rounded-[14px] bg-card px-3 py-2.5 shadow-[var(--shadow-cover)]">
                    <Avatar name={f.name} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <b className="text-[13.5px] font-semibold">{f.name}</b>
                      <span className="truncate text-xs text-muted-foreground">{f.note}</span>
                    </span>
                    <span className="flex gap-1">
                      {f.top.map((b) => <span key={b.id} className="w-[30px]"><Cover src={b.src} title={b.title} sizes="30px" /></span>)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2 px-[26px] pb-7 pt-6">
              <p className="cw-label">Chapter three</p>
              <h3 className="cw-h2">Your friends, between covers.</h3>
              <p className="cw-body">See what they’re reading. Borrow their lists. Argue politely about the ending.</p>
            </div>
          </article>
        </div>

        <div className="cw-rise mt-5 flex flex-wrap items-center gap-[18px] rounded-[20px] bg-secondary px-[26px] py-[22px]">
          <Download className="size-7" strokeWidth={1.75} />
          <div className="min-w-0 flex-1">
            <b className="cw-h3 block">Leaving Goodreads? Bring your whole library.</b>
            <p className="text-[13.5px] text-muted-foreground">Drop in your CSV during sign-up. Shelves and star ratings come across, free, on every account.</p>
          </div>
          <Link href="/auth" className="cw-btn cw-btn-ink">Import and join</Link>
        </div>
      </div>
    </section>
  );
}

// ── Book of the week (live) ───────────────────────────────────────────────────

function Spotlight({ community }: { community: Community }) {
  const trending = community.trendingBooks.find((b) => b.cover);
  const book = trending ?? community.popularBooks.find((b) => b.cover);
  if (!book) return null;
  return (
    <section className="cw-sec">
      <div className="cw-wrap grid items-center gap-16 min-[1041px]:grid-cols-2">
        <div className="cw-book3d">
          <Link href={`/b/${book.slug}`} className="cw-b3" aria-label={`${book.title} by ${book.author}`}>
            <span className="cw-b3-spine" style={{ backgroundImage: `url("${book.cover}")` }} />
            <Image src={book.cover} alt="" fill unoptimized sizes="240px" />
            <span className="cw-b3-pages" />
          </Link>
        </div>
        <div className="flex flex-col gap-6">
          <p className="cw-label">{trending ? "Most shelved this week" : "Most visited on Paperboxd"}</p>
          <h2 className="cw-h1">Every reread is a different book.</h2>
          <p className="cw-lead">Save the dog-eared page, the line that wrecked you, the friend who lent it to you. Your shelves are made of memories, and Paperboxd is where they live.</p>
          <div className="flex flex-col">
            <b className="cw-h3">{book.title}</b>
            <span className="text-sm text-muted-foreground">{book.author}</span>
          </div>
          {trending && trending.adds7d >= 2 && (
            <div className="flex flex-col"><span className="cw-h2 cw-num">{trending.adds7d}</span><span className="text-[13.5px] text-muted-foreground">readers shelved it this week</span></div>
          )}
          <div><Link href={`/b/${book.slug}`} className="cw-btn cw-btn-ink">Open the book</Link></div>
        </div>
      </div>
    </section>
  );
}

// ── Readers (live) ────────────────────────────────────────────────────────────

function Readers({ readers }: { readers: Community["readers"] }) {
  const list = readers.filter((r) => r.favoriteCovers.length >= 2).slice(0, 3);
  if (list.length < 3) return null;
  return (
    <section className="cw-sec !pt-6 scroll-mt-16" id="readers">
      <div className="cw-wrap">
        <SecHead label="Readers on Paperboxd" title="Profiles worth stealing from." lead="Your profile is your taste, shown in covers. Follow the people whose shelves you trust." />
        <div className="grid gap-5 min-[1041px]:grid-cols-3">
          {list.map((r) => (
            <Link
              key={r.username}
              href={`/u/${r.username}`}
              className="cw-rise flex flex-col gap-3.5 rounded-[18px] bg-card p-5 shadow-[0_0_0_1px_var(--border)] transition-[box-shadow,transform] duration-[320ms] ease-out hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_var(--input),var(--shadow-cover)]"
            >
              <div className="flex items-center gap-4">
                <Avatar src={r.avatar} name={r.name} className="cw-av-md" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <b className="cw-h3 truncate">{r.name}</b>
                  <span className="truncate text-[13.5px] text-muted-foreground">@{r.username} · {r.booksReadCount} read</span>
                </div>
                <span className="cw-btn cw-btn-line cw-btn-sm">View</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {r.favoriteCovers.slice(0, 4).map((c, i) => <Cover key={i} src={c} title={`${r.name}'s favourite`} sizes="90px" />)}
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Small rituals (feature illustrations) ─────────────────────────────────────

function Rituals({ books }: { books: LandingBook[] }) {
  const lit = books.filter((b) => b.tags?.includes("lit"));
  const fan = books.filter((b) => b.tags?.includes("myth")).slice(0, 3);
  const tile = "cw-rise flex min-h-[300px] flex-col justify-between gap-4 rounded-3xl bg-card p-6 shadow-[0_0_0_1px_var(--border)]";
  return (
    <section className="cw-sec !pt-6">
      <div className="cw-wrap">
        <SecHead label="Reasons to come back tomorrow" title="Small rituals, real habits." />
        <div className="grid gap-4 min-[641px]:grid-cols-2 min-[1041px]:grid-cols-4">
          <div className={cn(tile, "bg-[#3B3720] text-[#F3EFE2] shadow-none min-[641px]:col-span-2")}>
            <div className="flex items-center justify-between">
              <span className="cw-label !text-[#CFC8AE]">Paperboxd Daily</span>
              <span className="cw-pill !bg-white/10">5 min</span>
            </div>
            <div className="flex items-end gap-6">
              <div className="flex flex-1 flex-col gap-2">
                <p className="cw-h1 !text-[44px]">“Call me Ishmael.”</p>
                <p className="text-[13.5px] text-[#D9D3BD]">A five-minute path through a classic, every day.</p>
              </div>
              <span className="w-24 flex-none"><Cover title="Moby-Dick" author="Herman Melville" sizes="96px" /></span>
            </div>
          </div>

          <div className={tile}>
            <div className="flex items-center justify-between">
              <span className="cw-label">Streaks</span>
              <Flame className="size-7 fill-ember text-ember motion-safe:animate-[cw-flame_2.4s_ease-in-out_infinite]" strokeWidth={0} />
            </div>
            <div className="flex flex-col gap-4">
              <p className="cw-display cw-num !text-[72px]">12</p>
              <div className="flex gap-1.5" aria-hidden="true">
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                  <span key={i} className={cn("grid size-[30px] place-items-center rounded-full text-[11px] font-semibold", i < 5 ? "bg-foreground text-background" : "bg-secondary text-muted-foreground")}>{d}</span>
                ))}
              </div>
              <p className="text-[13.5px] text-muted-foreground">Log one page a day and watch it grow.</p>
            </div>
          </div>

          <div className={tile}>
            <span className="cw-label">Fusion</span>
            <div className="relative h-[120px]" aria-hidden="true">
              {fan.map((b, i) => (
                <span key={b.id} className="absolute bottom-0 w-[62px]" style={{ left: `${6 + i * 20}%`, transform: `rotate(${[-10, -3, 4][i]}deg)`, zIndex: i + 1 }}>
                  <Cover src={b.src} title={b.title} alt="" sizes="62px" />
                </span>
              ))}
            </div>
            <div className="flex flex-col gap-1">
              <b className="cw-h3">Fuse your shelf with a friend’s.</b>
              <p className="text-[13.5px] text-muted-foreground">See where your taste overlaps, and what to read next.</p>
            </div>
          </div>

          <div className={cn(tile, "min-[641px]:col-span-2")}>
            <span className="cw-label">Leaderboard</span>
            <div className="flex flex-col gap-2" aria-hidden="true">
              {[["Omar", 41], ["Maya", 33], ["Sana", 27]].map(([n, d], i) => (
                <div key={n} className="flex items-center gap-2.5 text-[13.5px]">
                  <span className="cw-num text-muted-foreground">{i + 1}</span>
                  <Avatar name={String(n)} className="cw-av-sm" />
                  <b className="flex-1 font-semibold">{n}</b>
                  <span className="cw-num">{d} days</span>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-1">
              <b className="cw-h3">Rank on streaks, not speed.</b>
              <p className="text-[13.5px] text-muted-foreground">Books, pages, diary entries, streak or XP. A poetry reader shouldn’t lose to someone speed-running airport thrillers.</p>
            </div>
          </div>

          <Link href="/search" className={cn(tile, "transition-[transform,box-shadow] duration-[320ms] ease-out hover:-translate-y-[3px] hover:shadow-[0_0_0_1px_var(--input),var(--shadow-cover)] min-[641px]:col-span-2")}>
            <span className="cw-label">Vibe search</span>
            <p className="cw-h2">“Slow, sad and beautiful, set by the sea.”</p>
            <div className="flex items-center gap-2">
              {lit.slice(0, 3).map((b) => <span key={b.id} className="w-14 flex-none"><Cover src={b.src} title={b.title} alt="" sizes="56px" /></span>)}
              <p className="ml-2 flex-1 text-[13.5px] text-muted-foreground">Describe a mood and get books, not keywords. Searches 4.8M titles.</p>
            </div>
          </Link>
        </div>
      </div>
    </section>
  );
}

// ── FAQ ───────────────────────────────────────────────────────────────────────

function Faq() {
  const [open, setOpen] = useState(0);
  const list = PBW_QS.filter((q) => q.top || FAQ_EXTRA.includes(q.q));
  return (
    <section className="cw-sec !pt-6 scroll-mt-16" id="faq">
      <div className="cw-wrap flex flex-wrap items-start gap-10">
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <p className="cw-label">FAQ</p>
          <h2 className="cw-h1">Asked, answered.</h2>
          <Link href="/faq" className="cw-link self-start">All {PBW_QS.length} questions <ArrowRight className="size-[15px]" strokeWidth={1.75} /></Link>
        </div>
        <div className="min-w-0 flex-[999_1_560px]">
          {list.map((q, i) => (
            <div key={q.q} className={cn("cw-acc", open === i && "open")}>
              <button type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
                {q.q}
                <Plus className="size-[18px]" strokeWidth={1.75} />
              </button>
              <div className="cw-acc-ans">
                {/* Static, trusted copy from web-sections.tsx (contains <em>/<a>). */}
                <div><p dangerouslySetInnerHTML={{ __html: q.a }} /></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Final call to action ──────────────────────────────────────────────────────

function Cta({ books, picks }: { books: LandingBook[]; picks: LandingBook[] }) {
  const [phrase, setPhrase] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setPhrase((p) => (p + 1) % PHRASES.length), 2400);
    return () => clearInterval(t);
  }, []);
  return (
    <section className="cw-sec !pt-0">
      <div className="cw-wrap">
        <div className="relative overflow-hidden rounded-[32px] bg-[#111110] px-8 py-20 text-center text-[#F6F6F4] shadow-[0_0_0_1px_var(--border)] max-sm:px-5 max-sm:py-14">
          <div className="pointer-events-none absolute inset-0 grid grid-cols-10 gap-3 p-3 opacity-[.16]" aria-hidden="true">
            {books.slice(0, 20).map((b) => <Cover key={b.id} src={b.src} title={b.title} alt="" sizes="80px" />)}
          </div>
          <div className="relative flex flex-col items-center gap-[22px]">
            <p className="cw-label !text-[#A9A89F]">Join the readers</p>
            <h2 className="cw-display !text-[clamp(44px,6vw,84px)]">Your shelf is waiting.</h2>
            {picks.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {picks.map((b) => <span key={b.id} className="w-14"><Cover src={b.src} title={b.title} sizes="56px" /></span>)}
                <span className="ml-2 text-[13.5px] text-[#CFCEC7]">A good start. Join and shelve them for real.</span>
              </div>
            )}
            <p className="cw-lead !text-[#CFCEC7]">
              Join free to <span key={phrase} className="cw-fadeUp inline-block font-semibold text-[#F6F6F4]">{PHRASES[phrase]}</span>.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className="cw-btn cw-btn-paper cw-btn-lg" onClick={() => signInWithGoogle()}>
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" /><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" /><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z" /><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z" /></svg>
                Continue with Google
              </button>
              <Link href="/auth" className="cw-btn cw-btn-lg text-[#F6F6F4] shadow-[inset_0_0_0_1px_rgb(246_246_244/.35)]">Use email</Link>
            </div>
            <p className="text-xs text-[#A9A89F]">No ads · no spam, ever</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function LandingPage() {
  const { books, loading } = useLandingBooks();
  const { community } = useCommunity();
  const [picks, setPicks] = useState<LandingBook[]>([]);
  const [aboutOpen, setAboutOpen] = useState(false);

  // The first funnel event, and the only one before an account exists (anon_id).
  useEffect(() => {
    track("landing_viewed");
  }, []);

  return (
    <div className="overflow-x-clip bg-background text-foreground">
      <LandingNav dialogOpen={aboutOpen} />
      <main>
        <Hero books={books} loading={loading} picks={picks} setPicks={setPicks} community={community} />
        <River activity={community.activity} />
        <HowItWorks books={books} />
        <Spotlight community={community} />
        <Readers readers={community.readers} />
        <Rituals books={books} />
        <Faq />
        <Cta books={books} picks={picks} />
      </main>
      <LandingFooter aboutOpen={aboutOpen} setAboutOpen={setAboutOpen} />
    </div>
  );
}
