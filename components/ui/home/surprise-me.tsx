"use client";

import * as React from "react";
import Link from "next/link";
import { Dices } from "lucide-react";
import { cn } from "@/lib/utils";
import { Cover } from "@/components/ui/shared/cover";
import { Spinner } from "@/components/ui/shared/spinner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/primitives/dialog";
import { trackRecClick } from "@/hooks/use-rec-impression";

type Surprise = {
  mode: string;
  label: string;
  because: string;
  book: { id: string; title: string; authors: string[]; cover_url: string; reason?: string; reasonType?: string };
};

/**
 * ✨ Surprise me. One book, one framing, one reason. The mode is chosen on
 * the server (weighted toward safe) so the button is fun before it is risky;
 * a reader who wants a specific kind of surprise can pick it after the first.
 */
export function SurpriseMe({ className }: { className?: string }) {
  const [result, setResult] = React.useState<Surprise | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Every failure here used to be swallowed, so a 401, a 500 or an empty pool
  // all looked identical to a dead button. Say which one it was instead: the
  // reader can act on "rate a few books first", not on silence.
  const roll = async (mode?: string) => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(`/api/recommendations/surprise${mode ? `?mode=${mode}` : ""}`);
      if (!r.ok) {
        setError(
          r.status === 401
            ? "Sign in again to be surprised."
            : "Couldn't pull a book just now. Try again."
        );
        return;
      }
      const d = (await r.json()) as { surprise: Surprise | null };
      if (!d.surprise) {
        setError("Nothing to pull from yet — rate a few books and try again.");
        return;
      }
      setResult(d.surprise);
    } catch {
      setError("Couldn't pull a book just now. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const b = result?.book;
  return (
    <div className={cn("flex flex-wrap items-center gap-3", className)}>
      {error && !result && (
        <p role="status" className="text-sm text-muted-foreground">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={() => roll()}
        disabled={loading}
        className="cw-btn cw-btn-line cw-btn-lg disabled:opacity-60"
      >
        {loading && !result ? <Spinner className="h-[18px] w-[18px]" /> : <Dices className="h-[18px] w-[18px]" aria-hidden />}
        Surprise me
      </button>

      <Dialog open={!!result} onOpenChange={(o) => !o && setResult(null)}>
        <DialogContent className="max-w-[460px] rounded-3xl p-7 text-center">
          {result && b && (
            <div className="flex flex-col items-center gap-4">
              <DialogHeader className="items-center">
                <DialogDescription className="cw-label">{result.label}</DialogDescription>
              </DialogHeader>
              <Link
                href={`/b/${b.id}`}
                onClick={() => trackRecClick(b.id, `surprise_${result.mode}`)}
                className="w-[170px]"
                aria-label={`Open ${b.title}`}
              >
                <Cover src={b.cover_url} title={b.title} author={b.authors?.[0]} sizes="170px" />
              </Link>
              <div className="cw-fadeUp flex flex-col gap-1">
                <DialogTitle className="cw-h2">{b.title}</DialogTitle>
                {b.authors?.[0] && <p className="text-sm text-muted-foreground">{b.authors[0]}</p>}
                <p className="mt-2 text-[15px] leading-snug text-ink-2">{result.because}</p>
              </div>
              <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Kind of surprise">
                {MODES.map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => roll(m)}
                    disabled={loading}
                    aria-pressed={m === result.mode}
                    className="cw-chip !h-9 !px-3.5 !text-[13px] disabled:opacity-60"
                  >
                    {label}
                  </button>
                ))}
              </div>
              {error && (
                <p role="status" className="text-sm text-muted-foreground">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <Link
                  href={`/b/${b.id}`}
                  onClick={() => trackRecClick(b.id, `surprise_${result.mode}`)}
                  className="cw-btn cw-btn-ink"
                >
                  Open book
                </Link>
                <button type="button" onClick={() => roll(result.mode)} disabled={loading} className="cw-btn cw-btn-line disabled:opacity-60">
                  {loading ? <Spinner /> : null}
                  Spin again
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

const MODES = [
  ["safe", "Safe"],
  ["unexpected", "Unexpected"],
  ["gem", "Hidden gem"],
  ["obsession", "Next obsession"],
  ["wild", "Wild"],
] as const;
