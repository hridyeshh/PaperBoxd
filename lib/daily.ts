// Paperboxd Daily text helpers, shared by the home cards (client) and the
// /daily/[slug] page (server) — so they cannot live in a "use client" file.

export function readTime(seconds: number): string {
  return seconds < 60 ? `${Math.max(15, Math.round(seconds / 15) * 15)} sec` : `${Math.round(seconds / 60)} min`;
}

/** "The Great Gatsby, Pachinko + 1 other" */
export function fromLine(books: { title: string }[]): string {
  const names = books.slice(0, 2).map((b) => b.title);
  const rest = books.length - names.length;
  return names.join(", ") + (rest > 0 ? ` + ${rest} other${rest === 1 ? "" : "s"}` : "");
}
