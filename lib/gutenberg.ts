import sanitizeHtml from "sanitize-html";

/**
 * Server-side fetch + sanitize of a Project Gutenberg HTML text for the
 * public-domain reader (app/b/[slug]/read). Third-party HTML is a trust
 * boundary: only gutenberg.org URLs are fetched, and the body goes through
 * an allowlist before it is rendered.
 */

const GUTENBERG_HOSTS = new Set(["www.gutenberg.org", "gutenberg.org"]);

/** True only for an https URL on gutenberg.org — never fetch anything else. */
export function isGutenbergUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && GUTENBERG_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

export interface GutenbergText {
  /** Sanitized inner HTML of <body>, images rewritten to absolute URLs. */
  html: string;
  /** Page the text was actually served from (after redirects); for the credit link. */
  sourceUrl: string;
}

export async function fetchGutenbergText(url: string): Promise<GutenbergText | null> {
  if (!isGutenbergUrl(url)) return null;

  // Public-domain texts don't change; a week keeps the reader off Gutenberg's
  // servers on every open.
  const res = await fetch(url, { next: { revalidate: 60 * 60 * 24 * 7 } });
  if (!res.ok) return null;
  // Gutenberg redirects ebooks/N.html.images → cache/epub/N/pgN-images.html,
  // and images are relative to that final page.
  const sourceUrl = res.url || url;
  if (!isGutenbergUrl(sourceUrl)) return null;

  const raw = await res.text();
  const bodyMatch = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(raw);
  const body = bodyMatch ? bodyMatch[1] : raw;

  const html = sanitizeHtml(body, {
    allowedTags: [
      "p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "div", "span", "section", "header", "footer", "blockquote", "pre",
      "em", "strong", "i", "b", "u", "small", "sub", "sup", "cite", "q", "abbr",
      "ul", "ol", "li", "dl", "dt", "dd", "table", "thead", "tbody", "tr", "th", "td",
      "img", "a", "figure", "figcaption",
    ],
    allowedAttributes: {
      a: ["href", "id", "name"],
      img: ["src", "alt", "width", "height"],
      // Gutenberg's own ids (pg-header, chapter anchors) drive in-page links.
      "*": ["id"],
    },
    allowedSchemes: ["https", "http"],
    // In-page anchors ("#chapter-1") stay; anything else must be https://gutenberg.org.
    exclusiveFilter: (frame) =>
      frame.tag === "a" && !!frame.attribs.href && !frame.attribs.href.startsWith("#") && !isGutenbergUrl(frame.attribs.href),
    transformTags: {
      img: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, src: absolutize(attribs.src, sourceUrl), loading: "lazy" },
      }),
    },
  });

  return { html, sourceUrl };
}

function absolutize(src: string | undefined, base: string): string {
  if (!src) return "";
  try {
    const abs = new URL(src, base).toString();
    return isGutenbergUrl(abs) ? abs : "";
  } catch {
    return "";
  }
}
