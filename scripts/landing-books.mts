// Resolves the landing wall's hand-picked books to real covers and writes
// app/api/books/landing/books.json, which /api/books/landing serves as-is.
// Rerun after editing CURATED, then commit books.json:
//   node --env-file=.env.local scripts/landing-books.mts
// (Node 22.18+ runs the TypeScript directly.) Takes ~20 s: one search per title,
// and each candidate cover is downloaded to rule out placeholders.
import { writeFileSync } from "node:fs";
import { getBestBookCover } from "../lib/utils.ts";

const GO_API = process.env.NEXT_PUBLIC_API_URL ?? "https://paperboxd-backend-production-d9e0.up.railway.app";
const OUT = new URL("../app/api/books/landing/books.json", import.meta.url);

// Well-known books with good covers. Tags drive the tap-three taste match on the
// client (lib/taste-match.ts); a book can carry more than one. `isbn` pins the
// cover to that edition (Open Library) where search picks a study guide, bundle
// or foreign edition; the slug still comes from search.
// ponytail: hand-picked list; swap titles here when the wall feels stale.
const CURATED: { t: string; a: string; tags: string[]; isbn?: string }[] = [
  { t: "Klara and the Sun", a: "Kazuo Ishiguro", tags: ["lit", "scifi"], isbn: "9780571364886" },
  { t: "Never Let Me Go", a: "Kazuo Ishiguro", tags: ["lit", "scifi"] },
  { t: "The Remains of the Day", a: "Kazuo Ishiguro", tags: ["lit"] },
  { t: "Normal People", a: "Sally Rooney", tags: ["lit"] },
  { t: "Tomorrow, and Tomorrow, and Tomorrow", a: "Gabrielle Zevin", tags: ["lit"] },
  { t: "Pachinko", a: "Min Jin Lee", tags: ["lit"] },
  { t: "A Little Life", a: "Hanya Yanagihara", tags: ["lit", "dark"] },
  { t: "Stoner", a: "John Williams", tags: ["lit"] },
  { t: "Demon Copperhead", a: "Barbara Kingsolver", tags: ["lit"] },
  { t: "Norwegian Wood", a: "Haruki Murakami", tags: ["lit"] },
  { t: "Kafka on the Shore", a: "Haruki Murakami", tags: ["lit", "myth"] },
  { t: "The God of Small Things", a: "Arundhati Roy", tags: ["lit"] },
  { t: "Americanah", a: "Chimamanda Ngozi Adichie", tags: ["lit"] },
  { t: "The Kite Runner", a: "Khaled Hosseini", tags: ["lit"] },
  { t: "Lessons in Chemistry", a: "Bonnie Garmus", tags: ["lit"] },
  { t: "The Seven Husbands of Evelyn Hugo", a: "Taylor Jenkins Reid", tags: ["lit"] },
  { t: "Where the Crawdads Sing", a: "Delia Owens", tags: ["lit", "dark"] },
  { t: "Piranesi", a: "Susanna Clarke", tags: ["myth", "dark"] },
  { t: "Circe", a: "Madeline Miller", tags: ["myth"] },
  { t: "The Song of Achilles", a: "Madeline Miller", tags: ["myth"] },
  { t: "The Hobbit", a: "J. R. R. Tolkien", tags: ["myth", "classic"] },
  { t: "The Night Circus", a: "Erin Morgenstern", tags: ["myth"] },
  { t: "The Name of the Wind", a: "Patrick Rothfuss", tags: ["myth"] },
  { t: "Dune", a: "Frank Herbert", tags: ["scifi"] },
  { t: "Project Hail Mary", a: "Andy Weir", tags: ["scifi"], isbn: "9780593135204" },
  { t: "The Martian", a: "Andy Weir", tags: ["scifi"] },
  { t: "The Midnight Library", a: "Matt Haig", tags: ["scifi", "lit"] },
  { t: "Station Eleven", a: "Emily St. John Mandel", tags: ["scifi", "lit"], isbn: "9780804172448" },
  { t: "Sea of Tranquility", a: "Emily St. John Mandel", tags: ["scifi"] },
  { t: "1984", a: "George Orwell", tags: ["scifi", "classic"], isbn: "9780141036144" },
  { t: "Fahrenheit 451", a: "Ray Bradbury", tags: ["scifi", "classic"], isbn: "9781451673319" },
  { t: "Brave New World", a: "Aldous Huxley", tags: ["scifi", "classic"], isbn: "9780099518471" },
  { t: "The Handmaid's Tale", a: "Margaret Atwood", tags: ["scifi", "dark"] },
  { t: "Frankenstein", a: "Mary Shelley", tags: ["classic", "dark"] },
  { t: "The Secret History", a: "Donna Tartt", tags: ["dark", "lit"] },
  { t: "Babel", a: "R. F. Kuang", tags: ["dark", "myth"] },
  { t: "Yellowface", a: "R. F. Kuang", tags: ["dark", "lit"] },
  { t: "Gone Girl", a: "Gillian Flynn", tags: ["dark"] },
  { t: "Rebecca", a: "Daphne du Maurier", tags: ["dark", "classic"] },
  { t: "Dracula", a: "Bram Stoker", tags: ["dark", "classic"] },
  { t: "The Great Gatsby", a: "F. Scott Fitzgerald", tags: ["classic"], isbn: "9780743273565" },
  { t: "Pride and Prejudice", a: "Jane Austen", tags: ["classic"], isbn: "9780141439518" },
  { t: "Jane Eyre", a: "Charlotte Brontë", tags: ["classic"], isbn: "9780141441146" },
  { t: "Mrs Dalloway", a: "Virginia Woolf", tags: ["classic", "lit"] },
  { t: "Crime and Punishment", a: "Fyodor Dostoevsky", tags: ["classic", "dark"] },
  { t: "Little Women", a: "Louisa May Alcott", tags: ["classic"] },
  { t: "The Bell Jar", a: "Sylvia Plath", tags: ["classic", "lit"] },
  { t: "One Hundred Years of Solitude", a: "Gabriel García Márquez", tags: ["classic", "myth"] },
  { t: "Beloved", a: "Toni Morrison", tags: ["classic", "lit"] },
  { t: "Atomic Habits", a: "James Clear", tags: ["nonfic"] },
  { t: "Deep Work", a: "Cal Newport", tags: ["nonfic"] },
  { t: "Sapiens", a: "Yuval Noah Harari", tags: ["nonfic"], isbn: "9780099590088" },
  { t: "Educated", a: "Tara Westover", tags: ["nonfic"], isbn: "9780399590504" },
  { t: "Thinking, Fast and Slow", a: "Daniel Kahneman", tags: ["nonfic"] },
];

type ImageLinks = Parameters<typeof getBestBookCover>[0];
type SearchItem = { id?: string; slug?: string; volumeInfo?: { title?: string; authors?: string[]; imageLinks?: ImageLinks } };
type LandingCover = { id: string; slug?: string; title: string; author: string; cover: string; tags: string[] };

const norm = (s = "") =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// Google's zoom=1 thumbnail is 128px wide; fife asks for the largest it has.
function sharpen(url: string): string {
  if (!url.includes("books.google.")) return url;
  return url.replace("&edge=curl", "").replace(/&fife=[^&]*/, "") + "&fife=w600";
}

// Placeholders ("image not available" PNGs, Open Library's 1px gif) are tiny or not JPEG.
async function isRealCover(url: string): Promise<boolean> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("jpeg")) return false;
    return (await r.arrayBuffer()).byteLength > 5000;
  } catch {
    return false;
  }
}

// Book search rate-limits bursts; back off and retry instead of dropping the title.
async function search(q: string): Promise<SearchItem[]> {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`${GO_API}/api/v1/books/search?q=${encodeURIComponent(q)}&page=1&page_size=10`).catch(() => null);
    if (r?.ok) return ((await r.json().catch(() => ({}))) as { items?: SearchItem[] }).items ?? [];
    if ((r && r.status !== 429 && r.status < 500) || attempt === 3) return [];
    await new Promise((res) => setTimeout(res, 1000 * attempt));
  }
}

async function resolve({ t, a, tags, isbn }: (typeof CURATED)[number]): Promise<LandingCover | null> {
  const surname = norm(a).split(" ").pop()!;
  const items = (await search(`${t} ${a}`)).filter(
    (it) => it.id && norm(it.volumeInfo?.title).startsWith(norm(t)) && norm(it.volumeInfo?.authors?.join(" ")).includes(surname),
  );
  const exact = items.find((it) => norm(it.volumeInfo?.title) === norm(t)) ?? items[0];
  if (isbn) {
    const pinned = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`;
    if (await isRealCover(pinned)) return { id: exact?.id ?? `isbn-${isbn}`, slug: exact?.slug, title: t, author: a, cover: pinned, tags };
  }
  // Exact title first (skips "deluxe edition", box sets), then non-Google covers.
  // Within an item, getBestBookCover already prefers ISBNdb over Open Library.
  const rank = (c: { it: SearchItem; cover: string }) =>
    (norm(c.it.volumeInfo?.title) === norm(t) ? 0 : 2) + (c.cover.includes("books.google.") ? 1 : 0);
  const candidates = items
    .map((it) => ({ it, cover: getBestBookCover(it.volumeInfo?.imageLinks) }))
    .filter((c): c is { it: SearchItem; cover: string } => !!c.cover)
    .sort((x, y) => rank(x) - rank(y));
  for (const { it, cover } of candidates.slice(0, 3)) {
    const url = sharpen(cover);
    if (await isRealCover(url)) return { id: it.id!, slug: it.slug, title: t, author: a, cover: url, tags };
  }
  return null;
}

const out: (LandingCover | null)[] = [];
for (let i = 0; i < CURATED.length; i += 4) out.push(...(await Promise.all(CURATED.slice(i, i + 4).map(resolve))));
const found = out.filter((b): b is LandingCover => !!b);
const missing = CURATED.filter((_, i) => !out[i]).map((c) => c.t);
// A search outage loses titles; keep the last good snapshot instead of shrinking the wall.
if (found.length < CURATED.length * 0.8) {
  console.error(`Only ${found.length}/${CURATED.length} resolved; books.json left as it was.`);
  process.exit(1);
}
writeFileSync(OUT, `[\n${found.map((b) => JSON.stringify(b)).join(",\n")}\n]\n`);
console.log(`${found.length}/${CURATED.length} books written to ${OUT.pathname}`);
if (missing.length) console.log(`No usable cover: ${missing.join(", ")}`);
