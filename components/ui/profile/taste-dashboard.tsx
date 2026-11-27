"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import { EmptyState } from "@/components/ui/shared/empty-state";
import { Spinner } from "@/components/ui/shared/spinner";

/**
 * The reader's own taste, drawn from the same numbers that rank their
 * recommendations. Every bar and every sentence has evidence behind it on the
 * backend (see service.GetTasteDashboard); the component only decides how to
 * draw what it is given, and draws nothing when `enough` is false rather than
 * padding thin data into confident-looking bars.
 *
 * It is the profile's Taste tab (own profile only), so it fetches only once
 * that tab is opened.
 */
type TasteBar = { axis: string; label: string; value: number; strength: number };
type TasteShift = { axis: string; label: string; direction: "up" | "down"; delta: number };
type TasteInsight = { kind: string; text: string };
type Dashboard = {
  bars: TasteBar[];
  shifts: TasteShift[];
  current_mood: string[];
  insights: TasteInsight[];
  top_genres: string[];
  top_authors: string[];
  dislikes: string[];
  books_rated: number;
  enough: boolean;
  /** False on the free tier: the summary fields are filled, the rest is empty. */
  plus: boolean;
};

// Mirrors the two conditions behind `enough` in service.GetTasteDashboard.
// Kept as named constants so the copy below cannot drift from the gate again.
const RATINGS_NEEDED = 5;
const PATTERNS_NEEDED = 3;

// Bars read as "you tend to love X"; a low value on an axis is a preference
// for its opposite, so show the opposite label rather than a short bar.
const opposite: Record<string, string> = {
  "Character-driven": "Plot over character",
  "Emotionally intense": "Light-hearted",
  "Plot-driven": "Quiet",
  "Fast-paced": "Slow-burn",
  Literary: "Plain-spoken",
  "Structurally ambitious": "Straightforward",
  Dark: "Warm",
  "Romance-led": "Romance-light",
  "Big worlds": "Grounded",
};

/** One of the two things the dashboard is waiting on, with its progress. */
function Requirement({ label, have, need, note }: { label: string; have: number; need: number; note: string }) {
  const met = have >= need;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <dt className="text-[14px]">{label}</dt>
        <dd className="cw-num shrink-0 text-[12px] text-muted-foreground">
          {Math.min(have, need)}/{need}
        </dd>
      </div>
      <div className="cw-bar">
        <i style={{ width: `${Math.min(100, (have / need) * 100)}%`, opacity: met ? 1 : 0.45 }} />
      </div>
      <p className="text-[12.5px] text-muted-foreground">{note}</p>
    </div>
  );
}

/**
 * Why the taste is not drawable yet, and what to do about it. `enough` is two
 * conditions on the backend (>= 5 ratings AND >= 3 axes with evidence), so
 * ratings alone never explained it: a reader past 5 ratings with thin axis
 * coverage was asked to "rate 0 more books". Both numbers are in the payload,
 * so name the one that is actually short.
 */
function NotEnoughYet({ data, onRate }: { data: Dashboard; onRate: () => void }) {
  const ratingsShort = Math.max(0, RATINGS_NEEDED - data.books_rated);
  const patternsShort = Math.max(0, PATTERNS_NEEDED - (data.bars?.length ?? 0));

  return (
    <div className="cw-tcard max-w-xl">
      <span className="cw-label">Your reading taste</span>
      <b className="cw-h2">Not enough to draw this honestly yet.</b>
      <p className="text-[14px] text-muted-foreground">It needs both of these:</p>
      <dl className="flex flex-col gap-4">
        <Requirement
          label="Books you’ve rated"
          have={data.books_rated}
          need={RATINGS_NEEDED}
          note={ratingsShort > 0 ? `${ratingsShort} more to go` : "Enough — this part is done"}
        />
        <Requirement
          label="Patterns we can back up"
          have={data.bars?.length ?? 0}
          need={PATTERNS_NEEDED}
          note={patternsShort > 0 ? "Your ratings so far point in too many directions to call" : "Enough — this part is done"}
        />
      </dl>
      <p className="text-[14px] text-muted-foreground">
        {ratingsShort > 0
          ? `Rate ${ratingsShort} more book${ratingsShort === 1 ? "" : "s"} you’ve finished. Ratings are the only thing this reads — shelving a book doesn’t count.`
          : "Keep rating the books you finish, and rate across the kinds of books you actually read. A pattern only shows up once several ratings agree on it."}
      </p>
      <button type="button" onClick={onRate} className="cw-btn cw-btn-ink self-start">
        Rate your books
      </button>
    </div>
  );
}

function Card({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="cw-tcard">
      <span className="cw-label">{label}</span>
      {children}
    </div>
  );
}

/** Strongest genres and returning authors: on both tiers when present. */
function Summary({ data }: { data: Dashboard }) {
  return (
    <>
      {data.top_genres?.length > 0 && (
        <Card label="Strongest genres">
          <b className="cw-h1 !text-[40px]">{data.top_genres[0]}</b>
          {data.top_genres.length > 1 && (
            <p className="text-[14px] text-muted-foreground">Then {data.top_genres.slice(1, 3).join(" · ")}</p>
          )}
        </Card>
      )}
      {data.top_authors?.length > 0 && (
        <Card label="Authors you return to">
          <ul className="flex flex-col gap-2.5">
            {data.top_authors.slice(0, 3).map((a) => (
              <li key={a} className="text-[15px] font-semibold">{a}</li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

/** The taste itself, once there is enough behind it to draw (Plus). */
function TasteBody({ data }: { data: Dashboard }) {
  return (
    <>
      <Card label="You tend to love">
        <ul className="flex flex-col gap-2.5">
          {data.bars.slice(0, 6).map((b, i) => {
            const flipped = b.value < 0.5;
            const label = flipped ? (opposite[b.label] ?? b.label) : b.label;
            const width = Math.round((flipped ? 1 - b.value : b.value) * 100);
            return (
              <li key={b.axis} className="cw-gbar">
                <span className="truncate">{label}</span>
                <span>
                  <i style={{ width: `${width}%`, opacity: 0.35 + b.strength * 0.65, animationDelay: `${i * 80}ms` }} />
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
      <Summary data={data} />
      {data.shifts.length > 0 && (
        <Card label="Your taste is evolving">
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[15px]">
            {data.shifts.map((s) => (
              <li key={s.axis}>
                <span className="mr-1 text-muted-foreground">{s.direction === "up" ? "↑" : "↓"}</span>
                {s.label}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {data.current_mood.length > 0 && (
        <Card label="Lately">
          <b className="cw-h3">{data.current_mood.join(" · ")}</b>
        </Card>
      )}
      {data.dislikes.length > 0 && (
        <Card label="Not for you">
          <b className="cw-h3">{data.dislikes.join(" · ")}</b>
        </Card>
      )}
      {data.insights.length > 0 && (
        <Card label="Patterns">
          <ul className="flex flex-col gap-2 text-[14.5px] text-ink-2">
            {data.insights.map((i) => (
              <li key={i.kind}>{i.text}</li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

export function TasteDashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const [data, setData] = React.useState<Dashboard | null>(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/users/me/taste")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Dashboard | null) => {
        if (cancelled) return;
        if (d) setData(d);
        else setFailed(true);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) {
    return <EmptyState className="mt-8" title="Couldn’t load your taste" description="Try again in a moment." />;
  }
  if (!data) {
    return (
      <div className="flex justify-center py-16 text-muted-foreground">
        <Spinner className="size-6" />
      </div>
    );
  }

  return (
    <div className="cw-fadeUp mt-8">
      {!data.enough ? (
        <NotEnoughYet data={data} onRate={() => router.push(`${pathname}?tab=Finished`)} />
      ) : (
        <>
          <div className="cw-taste">
            {data.plus ? (
              <TasteBody data={data} />
            ) : (
              <>
                <Summary data={data} />
                <Card label="Paperboxd Plus">
                  <p className="text-[14.5px] text-ink-2">
                    Your taste axes, how they have shifted, current mood and the patterns behind your ratings. Included with Plus — subscribe in the Paperboxd app and it unlocks here too.
                  </p>
                </Card>
              </>
            )}
          </div>
          <p className="mt-4 text-[12.5px] text-muted-foreground">From {data.books_rated} rated books.</p>
        </>
      )}
    </div>
  );
}
