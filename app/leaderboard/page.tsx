"use client";

import * as React from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import { HomeLayoutHeader } from "@/components/ui/layout/home-layout-header";
import { cn } from "@/lib/utils";

// Leaderboard (canvas Leaderboard board): who (Friends / Everyone) × what
// (Books / Pages / Streak / Thoughts), an ink #1 on the podium, ranked rows,
// and a sticky "You're #N" bar. Friends come back as one list and are sorted
// here; Everyone is ranked by the server per metric.
// ponytail: the board's rank-change arrows and per-reader covers are left out,
// since the API sends neither. Add them when /leaderboard returns them.

type Entry = {
  user_id: string;
  username: string;
  books_read: number;
  pages_read: number;
  thoughts: number;
  current_streak: number;
  books_rank: number | null;
  pages_rank: number | null;
  thoughts_rank: number | null;
  streak_rank: number | null;
};

const METRICS = [
  { id: "books", label: "Books", unit: "books", short: "books", key: "books_read", rank: "books_rank" },
  { id: "pages", label: "Pages", unit: "pages", short: "pages", key: "pages_read", rank: "pages_rank" },
  { id: "streak", label: "Streak", unit: "day streak", short: "days", key: "current_streak", rank: "streak_rank" },
  { id: "thoughts", label: "Thoughts", unit: "thoughts", short: "thoughts", key: "thoughts", rank: "thoughts_rank" },
] as const;

const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString("en-US");
const initials = (u: string) => u.slice(0, 2).toUpperCase();

/** One list per URL, cached in localStorage so a 429/503 or a slow network still shows the last board. */
function useBoard(url: string, retry: number) {
  const [state, setState] = React.useState<{ list: Entry[]; loading: boolean; error: boolean }>({ list: [], loading: true, error: false });
  React.useEffect(() => {
    let cancelled = false;
    const key = `pb_lb_${url}`;
    let cached: Entry[] = [];
    try { cached = (JSON.parse(localStorage.getItem(key) ?? "null")?.list ?? []) as Entry[]; } catch { /* storage blocked */ }
    setState({ list: cached, loading: cached.length === 0, error: false });
    fetch(url)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data) => {
        if (cancelled) return;
        const list = (data?.leaderboard ?? []) as Entry[];
        setState({ list, loading: false, error: false });
        try { localStorage.setItem(key, JSON.stringify({ list, ts: Date.now() })); } catch { /* storage full */ }
      })
      .catch(() => { if (!cancelled) setState((s) => ({ ...s, loading: false, error: s.list.length === 0 })); });
    return () => { cancelled = true; };
  }, [url, retry]);
  return state;
}

export default function LeaderboardPage() {
  const { user, isAuthenticated } = useAuth();
  const [wantFriends, setWantFriends] = React.useState(true);
  const [mi, setMi] = React.useState(2); // the board opens on Streak
  const [retry, setRetry] = React.useState(0);
  const [me, setMe] = React.useState<Entry | null>(null);

  const friends = isAuthenticated && wantFriends;
  const m = METRICS[mi];
  const url = friends ? "/api/leaderboard/friends" : `/api/leaderboard?tab=${m.id}`;
  const { list, loading, error } = useBoard(url, retry);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    fetch("/api/leaderboard/me").then((r) => (r.ok ? r.json() : null)).then((d) => d && setMe(d as Entry)).catch(() => {});
  }, [isAuthenticated]);

  const ranked = friends ? [...list].sort((a, b) => (b[m.key] ?? 0) - (a[m.key] ?? 0)) : list;
  const meIdx = user?.username ? ranked.findIndex((e) => e.username === user.username) : -1;
  const myRank = meIdx >= 0 ? meIdx + 1 : friends ? null : me?.[m.rank] ?? null;
  const ahead = meIdx > 0 ? ranked[meIdx - 1] : null;
  const myNote =
    meIdx === 0 ? (friends ? "Top of your friends" : "Top of everyone")
    : ahead ? `${fmt((ahead[m.key] ?? 0) - (ranked[meIdx][m.key] ?? 0))} ${m.short} behind @${ahead.username}`
    : myRank ? `${fmt(me?.[m.key])} ${m.short}`
    : "Log a few pages to get on the board";

  const podium = ranked.slice(0, 3);
  const rows = ranked.slice(3);

  return (
    <div className="flex min-h-screen flex-col">
      <HomeLayoutHeader />
      <main className="cw-wrap flex-1 pb-24 pt-[104px] max-md:pt-[88px]" style={{ maxWidth: 1080 }}>
        <div className="mb-6 flex flex-col gap-2">
          <h1 className="cw-h1">Leaderboard</h1>
          <p className="cw-lead max-w-[560px]">
            Rank on what matters to you. Rank on streak and a poetry reader isn&apos;t losing to someone speed-running airport thrillers.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="cw-seg w-[280px] max-w-full" role="tablist" aria-label="Who">
            <span className="cw-seg-ind" style={{ width: "calc((100% - 8px) / 2)", transform: `translateX(${friends ? 0 : 100}%)` }} />
            <button type="button" role="tab" aria-selected={friends} disabled={!isAuthenticated} onClick={() => setWantFriends(true)}
              title={isAuthenticated ? undefined : "Sign in to rank with friends"}>Friends</button>
            <button type="button" role="tab" aria-selected={!friends} onClick={() => setWantFriends(false)}>Everyone</button>
          </div>
          <div className="cw-seg w-[440px] max-w-full" role="tablist" aria-label="Rank by">
            <span className="cw-seg-ind" style={{ width: "calc((100% - 8px) / 4)", transform: `translateX(${mi * 100}%)` }} />
            {METRICS.map((x, i) => (
              <button key={x.id} type="button" role="tab" aria-selected={i === mi} onClick={() => setMi(i)}>{x.label}</button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="cw-lb-rows mt-8" aria-busy="true" aria-label="Loading leaderboard">
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className="cw-lb-row animate-pulse">
                <span className="h-3 w-6 rounded bg-[var(--surface-2)]" />
                <span className="cw-av bg-[var(--surface-2)]" />
                <span className="h-3.5 w-32 rounded bg-[var(--surface-2)]" />
                <span className="h-3.5 w-14 rounded bg-[var(--surface-2)]" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="cw-card mt-8 flex flex-col items-center gap-3 px-6 py-14 text-center">
            <p className="cw-h3">Couldn&apos;t load the leaderboard.</p>
            <p className="text-sm text-muted-foreground">Check your connection and try again.</p>
            <button type="button" className="cw-btn cw-btn-line" onClick={() => setRetry((r) => r + 1)}>Try again</button>
          </div>
        ) : ranked.length === 0 ? (
          <div className="cw-card mt-8 flex flex-col items-center gap-3 px-6 py-14 text-center">
            <p className="cw-h3">{friends ? "No friends on the board yet." : "Nobody on the board yet."}</p>
            <p className="text-sm text-muted-foreground">{friends ? "Follow readers and they show up here." : "Log a few pages and you could be first."}</p>
            <Link href={friends ? "/search" : "/"} className="cw-btn cw-btn-ink">{friends ? "Find readers" : "Log pages"}</Link>
          </div>
        ) : (
          <>
            <section className="cw-lb-podium" aria-label="Top three">
              {podium.map((p, i) => (
                <Link key={p.user_id} href={`/u/${p.username}`} className={cn("cw-lb-pod", i === 0 && "first")} style={{ order: [2, 1, 3][i] }}>
                  <span className="cw-num text-[13px] font-semibold">#{i + 1}</span>
                  <span className="cw-av cw-av-md">{initials(p.username)}</span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <b className="cw-h3 truncate">@{p.username}</b>
                    <span className="cw-h2 cw-num">{fmt(p[m.key])}</span>
                    <span className="muted text-sm">{m.unit}</span>
                  </span>
                </Link>
              ))}
            </section>

            {rows.length > 0 && (
              <section className="cw-lb-rows" aria-label="Rankings">
                {rows.map((r, i) => (
                  <Link key={r.user_id} href={`/u/${r.username}`} className={cn("cw-lb-row", r.username === user?.username && "me")}>
                    <span className="cw-num text-muted-foreground">#{i + 4}</span>
                    <span className="cw-av">{initials(r.username)}</span>
                    <b className="truncate font-semibold">@{r.username}</b>
                    <span className="cw-num text-right font-semibold">
                      {fmt(r[m.key])} <span className="font-normal text-muted-foreground">{m.short}</span>
                    </span>
                  </Link>
                ))}
              </section>
            )}
          </>
        )}

        {isAuthenticated && !loading && (
          <div className="cw-lb-me" role="status">
            <span className="cw-av">{initials(user?.username ?? "")}</span>
            <span className="flex min-w-0 flex-col">
              <b className="text-[15px]">{myRank ? `You're #${fmt(myRank)}` : "You're not ranked yet"}</b>
              <span className="truncate text-[13px] opacity-75">{myNote}</span>
            </span>
            <Link href="/" className="cw-btn cw-btn-paper cw-btn-sm ml-auto">Log pages</Link>
          </div>
        )}
      </main>
    </div>
  );
}
