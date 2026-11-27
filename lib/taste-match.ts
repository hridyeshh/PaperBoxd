// Tap-three taste match for the signed-out landing. No network: the curated
// wall books carry taste tags (scripts/landing-books.mts), and a book
// scores one point per pick that shares each of its tags.
// ponytail: tag overlap, not a model; good enough for a 54-book wall.

type Tagged = { id: string; tags?: string[] };

/** Books that sit closest to the picks, best first; ties keep wall order. */
export function tasteMatches<T extends Tagged>(picks: T[], all: T[], max = 7): T[] {
  const weight = new Map<string, number>();
  for (const p of picks) for (const t of p.tags ?? []) weight.set(t, (weight.get(t) ?? 0) + 1);
  const picked = new Set(picks.map((p) => p.id));
  return all
    .filter((b) => !picked.has(b.id))
    .map((b) => ({ b, score: (b.tags ?? []).reduce((n, t) => n + (weight.get(t) ?? 0), 0) }))
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score)
    .slice(0, max)
    .map((x) => x.b);
}
