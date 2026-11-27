"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BellOff, SquarePen, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Avatar,
  type ConversationSummary,
  dm,
  DmError,
  displayName,
  INBOX_CHANGED,
  type Person,
  PrivacyNote,
  shortTime,
} from "./message-parts";
import { Thread } from "./thread";

type Box = "accepted" | "request";
type ListPage = { conversations?: ConversationSummary[]; next_cursor?: string };
type Badge = { unread: number; requests: number };

const LIST_POLL_MS = 15_000;
const label = "font-mono text-[11px] font-medium uppercase tracking-[0.09em] text-muted-foreground";

/** /inbox — conversation list beside the open chat. ?c=<id> opens a chat, ?to=<username> starts one. */
export function Inbox() {
  const router = useRouter();
  const params = useSearchParams();
  const selected = params.get("c");
  const to = params.get("to");

  const [box, setBox] = React.useState<Box>("accepted");
  const [rows, setRows] = React.useState<ConversationSummary[]>([]);
  const [cursor, setCursor] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [listError, setListError] = React.useState(false);
  const [badge, setBadge] = React.useState<Badge>({ unread: 0, requests: 0 });
  const [draft, setDraft] = React.useState<Person | null>(null);
  const [composing, setComposing] = React.useState(false);
  const loadedMoreRef = React.useRef(false);

  const go = React.useCallback((q: string) => router.replace(`/inbox${q}`, { scroll: false }), [router]);

  const refresh = React.useCallback(async () => {
    try {
      const [page, b] = await Promise.all([dm<ListPage>(`conversations?box=${box}`), dm<Badge>("conversations/badge")]);
      const fresh = page.conversations ?? [];
      setRows((prev) => {
        if (!loadedMoreRef.current) return fresh;
        // Keep the older rows "Load more" fetched; only the first page is replaced.
        const ids = new Set(fresh.map((c) => c.id));
        const oldest = Date.parse(fresh[fresh.length - 1]?.last_message.created_at ?? "");
        return [...fresh, ...prev.filter((r) => !ids.has(r.id) && Date.parse(r.last_message.created_at) < oldest)];
      });
      if (!loadedMoreRef.current) setCursor(page.next_cursor ?? "");
      setBadge(b);
      setListError(false);
      window.dispatchEvent(new Event(INBOX_CHANGED));
    } catch {
      setListError(true);
    } finally {
      setLoading(false);
    }
  }, [box]);

  React.useEffect(() => {
    loadedMoreRef.current = false;
    setLoading(true);
    refresh();
    const t = setInterval(() => !document.hidden && refresh(), LIST_POLL_MS);
    window.addEventListener("focus", refresh);
    return () => { clearInterval(t); window.removeEventListener("focus", refresh); };
  }, [refresh]);

  const loadMore = async () => {
    try {
      const page = await dm<ListPage>(`conversations?box=${box}&before=${encodeURIComponent(cursor)}`);
      loadedMoreRef.current = true;
      setRows((prev) => {
        const ids = new Set(prev.map((r) => r.id));
        return [...prev, ...(page.conversations ?? []).filter((c) => !ids.has(c.id))];
      });
      setCursor(page.next_cursor ?? "");
    } catch {
      toast.error("Couldn't load more chats.");
    }
  };

  // Open a chat with someone by username: the existing one, or a draft.
  const openWith = React.useCallback(async (username: string) => {
    try {
      const r = await dm<{ conversation_id: string; them: Person }>(`conversations/with/${encodeURIComponent(username)}`);
      if (r.conversation_id) {
        setDraft(null);
        go(`?c=${r.conversation_id}`);
      } else {
        setDraft(r.them);
        go(`?to=${encodeURIComponent(r.them.username)}`);
      }
    } catch (e) {
      toast.error(
        e instanceof DmError && e.status === 403 ? "You can't message this reader."
          : e instanceof DmError && e.status === 404 ? `No reader called @${username}.`
          : "Couldn't open that chat.",
      );
      go("");
    }
  }, [go]);

  // ?to= from a profile's Message button or a shared link.
  React.useEffect(() => {
    if (to && !selected && draft?.username !== to) openWith(to);
  }, [to, selected, draft?.username, openWith]);

  const openChat = selected ?? (to && draft ? null : undefined);
  const showThread = openChat !== undefined;

  return (
    <div className="mx-auto flex h-[calc(100dvh-64px)] max-w-[1280px] md:px-8 md:py-6">
      <div className="flex min-h-0 w-full overflow-hidden bg-background md:rounded-[18px] md:bg-card md:shadow-[0_0_0_1px_var(--border)]">
        {/* ── List ── */}
        <aside className={cn("min-h-0 w-full flex-col border-border md:flex md:w-[340px] md:flex-none md:border-r", showThread ? "hidden" : "flex")}>
          <div className="flex h-16 flex-none items-center justify-between px-4">
            <h1 className="text-[22px] font-semibold tracking-[-0.03em]">Messages</h1>
            <button
              type="button"
              aria-label="New message"
              title="New message"
              onClick={() => setComposing((v) => !v)}
              className="grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              {composing ? <X className="size-[18px]" strokeWidth={1.75} /> : <SquarePen className="size-[18px]" strokeWidth={1.75} />}
            </button>
          </div>

          {composing && (
            <NewMessage
              onPick={(username) => { setComposing(false); openWith(username); }}
            />
          )}

          <div className="flex flex-none gap-1 px-4 pb-2" role="tablist" aria-label="Messages">
            {(["accepted", "request"] as const).map((b) => (
              <button
                key={b}
                type="button"
                role="tab"
                aria-selected={box === b}
                onClick={() => setBox(b)}
                className={cn(
                  "inline-flex h-9 items-center rounded-full px-3.5 text-sm font-medium transition-colors",
                  box === b ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {b === "accepted" ? "Inbox" : "Requests"}
                {b === "request" && badge.requests > 0 && <span className="ml-1.5 font-mono text-xs">{badge.requests}</span>}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pb-4">
            {loading ? (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">Loading…</p>
            ) : listError && rows.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">Couldn&apos;t load your messages.</p>
            ) : rows.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-muted-foreground">
                {box === "request" ? "No message requests." : "No messages yet. Start one from a reader's profile, or with the pencil above."}
              </p>
            ) : (
              rows.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => { setDraft(null); go(`?c=${c.id}`); }}
                  aria-current={c.id === selected ? "true" : undefined}
                  className={cn(
                    "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/70",
                    c.id === selected && "bg-secondary",
                  )}
                >
                  <Avatar person={c.them} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className={cn("truncate text-[15px] tracking-[-0.012em]", c.unread_count ? "font-semibold" : "font-medium")}>
                        {displayName(c.them)}
                      </span>
                      <span className="ml-auto flex-none font-mono text-[11px] text-muted-foreground">
                        {c.last_message.created_at ? shortTime(c.last_message.created_at) : ""}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span className={cn("truncate text-[13.5px]", c.unread_count ? "text-foreground" : "text-muted-foreground")}>
                        {c.last_message.from_me ? "You: " : ""}{c.last_message.text}
                      </span>
                      {c.muted && <BellOff aria-label="Muted" className="ml-auto size-3.5 flex-none text-muted-foreground" />}
                      {c.unread_count > 0 && (
                        <span className={cn("grid h-5 min-w-5 flex-none place-items-center rounded-full bg-primary px-1.5 font-mono text-[11px] text-primary-foreground", !c.muted && "ml-auto")}>
                          {c.unread_count}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              ))
            )}
            {cursor && rows.length > 0 && (
              <button type="button" onClick={loadMore} className="mx-auto mt-2 block text-sm font-medium text-muted-foreground hover:text-foreground">
                Load more
              </button>
            )}
          </div>
        </aside>

        {/* ── Chat ── */}
        <section className={cn("min-h-0 min-w-0 flex-1 flex-col", showThread ? "flex" : "hidden md:flex")}>
          {showThread ? (
            <Thread
              key={openChat ?? `draft-${draft?.username}`}
              conversationId={openChat ?? null}
              draft={draft}
              onBack={() => { setDraft(null); go(""); }}
              onSent={(id) => { setDraft(null); go(`?c=${id}`); refresh(); }}
              onChanged={refresh}
              onGone={() => { go(""); refresh(); }}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-8 text-center">
              <p className={label}>Messages</p>
              <p className="text-[19px] font-semibold tracking-[-0.016em]">Send a book, not just a message.</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                Pick a chat, or start one with the pencil. Books, lists and thoughts you send show up as cards.
              </p>
              <PrivacyNote className="mt-4" />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

type FoundUser = { id?: string; username: string; name?: string; avatar?: string; avatar_url?: string };

function NewMessage({ onPick }: { onPick: (username: string) => void }) {
  const [q, setQ] = React.useState("");
  const [users, setUsers] = React.useState<FoundUser[]>([]);

  React.useEffect(() => {
    if (!q.trim()) { setUsers([]); return; }
    let cancelled = false;
    const t = setTimeout(() => {
      fetch(`/api/users/search?q=${encodeURIComponent(q.trim())}&limit=8`)
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => !cancelled && setUsers(json?.users ?? []))
        .catch(() => !cancelled && setUsers([]));
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q]);

  return (
    <div className="flex-none px-4 pb-3">
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search readers"
        aria-label="Search readers"
        className="h-10 w-full rounded-full bg-secondary px-4 text-sm outline-none placeholder:text-muted-foreground focus:bg-background focus:shadow-[inset_0_0_0_1.5px_var(--foreground)]"
      />
      {q.trim() && (
        <div className="mt-2 flex max-h-64 flex-col overflow-y-auto">
          {users.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No readers found.</p>
          ) : (
            users.map((u) => (
              <button
                key={u.id ?? u.username}
                type="button"
                onClick={() => onPick(u.username)}
                className="flex items-center gap-3 rounded-[12px] p-2 text-left transition-colors hover:bg-secondary"
              >
                <Avatar person={{ user_id: u.id ?? "", username: u.username, name: u.name ?? "", avatar_url: u.avatar_url ?? u.avatar }} size={32} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{u.name || u.username}</span>
                  <span className="block truncate text-[13px] text-muted-foreground">@{u.username}</span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
