"use client";

// "Readers to follow" rail. The reason under each name is written by the
// backend (handler/users.go suggestedUserReason) so web, iOS and Android all
// explain a suggestion the same way — and only ever with a claim the data
// supports.

import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/book/social-proof";
import { Spinner } from "@/components/ui/shared/spinner";
import { track } from "@/lib/analytics";

type SuggestedReader = {
  id: string;
  username: string;
  name?: string;
  avatar_url?: string;
  bio?: string;
  books_read_count?: number;
  reason?: string;
};

export function SuggestedReaders({ enabled, className }: { enabled: boolean; className?: string }) {
  const [readers, setReaders] = React.useState<SuggestedReader[]>([]);
  const [followed, setFollowed] = React.useState<Set<string>>(new Set());
  const [pending, setPending] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetch("/api/onboarding/suggested-readers?limit=8")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { users?: SuggestedReader[] } | null) => {
        if (!cancelled && d?.users) setReaders(d.users);
      })
      .catch(() => {
        /* non-critical */
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  const follow = React.useCallback(
    async (reader: SuggestedReader) => {
      setPending(reader.username);
      try {
        const res = await fetch(`/api/users/${encodeURIComponent(reader.username)}/follow`, {
          method: "POST",
        });
        if (res.ok) {
          setFollowed((prev) => new Set(prev).add(reader.username));
          track("suggested_reader_followed", { reason: reader.reason ?? "" });
        }
      } catch {
        /* leave the button as-is; the reader can retry */
      } finally {
        setPending(null);
      }
    },
    [],
  );

  if (!enabled || readers.length < 3) return null;

  return (
    <section className={className}>
      <div className="mb-6 flex flex-col gap-1">
        <p className="cw-label">Readers to follow</p>
        <h2 className="cw-h2">People worth following</h2>
      </div>

      <div className="scrollbar-hide -mx-0.5 flex snap-x snap-proximity gap-4 overflow-x-auto px-0.5 pb-2">
        {readers.map((r) => {
          const name = r.name || r.username;
          const isFollowed = followed.has(r.username);
          return (
            <div key={r.id} className="cw-fcard w-[220px] shrink-0 snap-start">
              <Link href={`/u/${r.username}`} className="flex items-center gap-3">
                <Avatar src={r.avatar_url} name={name} className="cw-av-md" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{name}</div>
                  <div className="truncate text-xs text-muted-foreground">@{r.username}</div>
                </div>
              </Link>
              {r.reason && <p className="line-clamp-2 min-h-[2.6em] text-[13px] leading-snug text-muted-foreground">{r.reason}</p>}
              <button
                type="button"
                disabled={isFollowed || pending === r.username}
                onClick={() => follow(r)}
                className={cn("cw-btn cw-btn-sm mt-auto w-full", isFollowed ? "cw-btn-soft text-muted-foreground" : "cw-btn-ink")}
              >
                {pending === r.username ? <Spinner /> : isFollowed ? "Following" : "Follow"}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
