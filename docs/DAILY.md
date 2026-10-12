# Paperboxd Daily

A small daily set of editorial pieces at the top of the signed-in web home: at most five cards, then "That's all for today." Nothing is written by AI when the page loads. Every card comes from a person or from real Paperboxd activity.

## What a reader sees

| # | Kind | Source | Who gets it |
|---|------|--------|-------------|
| 01 | `question` / `idea` | `daily_atoms` (editorial) | Same for everyone today (seed = day) |
| 02 | `pick` | Recommendation pool: hidden gem, else because-you-loved / trait | Personal; removed from the rails below |
| 03 | `thought` | A public thought: standalone, linked to a book, 80–600 characters, from the last 180 days, not your own, author public and not deleted, no block either way. Picked from the top 20 by likes | Rotates per reader |
| 04 | `rabbit_hole` | `daily_atoms` | Prefers topics that match the reader's genres |
| 05 | `passage` | `daily_atoms` (must be `public_domain` with a gutenberg.org URL) | Prefers topics that match the reader's genres |

Picks don't change within a day for a reader (FNV hash of the user id plus the day number, in the reader's `?tz=`). If a kind has nothing to show, its card is left out.

## Where it lives

**Backend (`paperboxd-backend`)**
- `migrations/000055_daily_atoms.*`: the table, plus the `daily` flag row (default `false`)
- `internal/service/daily.go`: `buildDaily`, `GetDailyAtom`, `pickAtom` (tests in `daily_test.go`)
- `internal/service/feed.go`: `FeedResponse.daily`, built first so its pick isn't repeated in the rails
- `GET /api/v1/daily/{slug}`: public, published atoms only, `Cache-Control: public, max-age=300`
- `cmd/seed-daily` + `content/daily/atoms.json`: the file is the source of truth; atoms are upserted by slug
- Events `daily_opened` and `daily_shared` (metadata: `kind`, `slug`, `position`)

**Web**
- `components/ui/home/daily.tsx`: `DailySection`, one card per kind, `DailyShareButton`
- `app/daily/[slug]/page.tsx`: public detail page with metadata and share. Rabbit holes show a step-by-step path. It ends with a "read the book behind this" link.
- `lib/daily.ts`: `readTime` and `fromLine` (shared by server and client)
- The Home page renders Daily only when `feed.daily` is non-empty. Otherwise the page is unchanged.

## Shipping it

1. Deploy the backend. Migration 000055 applies automatically on boot.
2. Review `content/daily/atoms.json`. The 8 sample atoms are all `"status": "draft"`. Set the ones you approve to `"published"`.
3. `go run ./cmd/seed-daily --dry-run`, then read each `daily seed: book ... title=` line. A wrong ISBN puts the wrong book on the card.
4. `go run ./cmd/seed-daily`
5. `UPDATE feature_flags SET value = 'true' WHERE key = 'daily';` (takes effect within 60s, no redeploy)
6. Deploy the web app.

Recommended: publish at least 14 question/idea atoms before turning the flag on, so the shared card doesn't repeat within two weeks.

## Not built (add when needed)
- Server-side read state. "Opened" is stored per browser, per day, in localStorage.
- Rendering on iOS and Android. The payload is already in `/recommendations/feed`.
- Share images. Sharing is link-only, with a text OpenGraph preview.
- Generated rabbit holes (embedding chains). Paths are written by hand for now.
- Caching the atom shelf per day (for when there are hundreds of atoms).
