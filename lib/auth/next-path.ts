/**
 * Where to send a reader after sign-in or sign-up, e.g. back to the book the
 * sign-up gate opened on. Kept in sessionStorage so it survives the Google
 * round trip and onboarding; the home page takes it once onboarding is done.
 */
const KEY = "pb_next";

/** Same-site paths only: "/b/x" yes; "//evil.com", "/\\evil.com" and full URLs no. */
export function safeNext(path: string | null | undefined): string | null {
  return path && path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\") ? path : null;
}

/** Remember `path`, or forget any earlier one when it's missing or unsafe. */
export function rememberNext(path: string | null | undefined) {
  const safe = safeNext(path);
  try {
    if (safe) sessionStorage.setItem(KEY, safe);
    else sessionStorage.removeItem(KEY);
  } catch {
    // storage blocked: the reader lands on home, as before
  }
}

/** The remembered path (cleared as it's read), or null. */
export function takeNext(): string | null {
  try {
    const path = safeNext(sessionStorage.getItem(KEY));
    sessionStorage.removeItem(KEY);
    return path;
  } catch {
    return null;
  }
}
