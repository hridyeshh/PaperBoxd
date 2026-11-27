"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, ImagePlus, MoreHorizontal, SendHorizontal, Sticker, X } from "lucide-react";
import { toast } from "sonner";
import { Dropdown } from "@/components/ui/primitives/dropdown";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/primitives/dialog";
import { Cover } from "@/components/ui/shared/cover";
import { cn } from "@/lib/utils";
import {
  AttachmentCard,
  Avatar,
  type ConversationPage,
  dm,
  DmError,
  displayName,
  type Message,
  type Person,
  PrivacyNote,
  shortTime,
} from "./message-parts";

// Delivery is polling (docs/MESSAGES.md): an open chat asks for ?after=<last id>.
const POLL_MS = 4000;

const btnInk = "inline-flex h-10 items-center justify-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-transform active:scale-[.97] disabled:opacity-50";
const btnLine = "inline-flex h-10 items-center justify-center rounded-full px-4 text-sm font-medium shadow-[inset_0_0_0_1px_var(--input)] transition-shadow hover:shadow-[inset_0_0_0_1px_var(--foreground)]";
const iconBtn = "grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-40";
const label = "font-mono text-[11px] font-medium uppercase tracking-[0.09em] text-muted-foreground";

type Meta = Omit<ConversationPage, "messages" | "has_more">;
type Ref = { kind: string; ref_id: string };
type Pending = Ref & { title?: string; author?: string; cover?: string; preview?: string };
type Confirm = { title: string; body: string; cta: string; run: () => void };

function mergeById(a: Message[], b: Message[]) {
  const byId = new Map(a.map((m) => [m.id, m]));
  for (const m of b) byId.set(m.id, m);
  return [...byId.values()].sort((x, y) => x.id - y.id);
}

function sendError(e: unknown) {
  if (!(e instanceof DmError)) return "Couldn't send. Check your connection.";
  if (e.status === 403) return "You can't message this reader.";
  if (e.status === 422) return "That attachment isn't available any more.";
  if (e.status === 429) {
    if (/daily/i.test(e.message)) return "You've started 20 new chats today. Try again tomorrow.";
    if (/request/i.test(e.message)) return "They haven't accepted yet. You can send 3 messages until they do.";
    return "Slow down a little, then try again.";
  }
  return e.message;
}

export function Thread({
  conversationId,
  draft,
  onBack,
  onSent,
  onChanged,
  onGone,
}: {
  /** null while composing to someone you have no chat with yet. */
  conversationId: string | null;
  draft: Person | null;
  onBack: () => void;
  /** First message of a new chat went through; switch to it. */
  onSent: (conversationId: string) => void;
  /** Something the inbox list shows changed (read, sent, accepted, muted). */
  onChanged: () => void;
  onGone: () => void;
}) {
  const [meta, setMeta] = React.useState<Meta | null>(null);
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [hasMore, setHasMore] = React.useState(false);
  const [loading, setLoading] = React.useState(!!conversationId);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [confirm, setConfirm] = React.useState<Confirm | null>(null);

  const scrollRef = React.useRef<HTMLDivElement>(null);
  const lastIdRef = React.useRef(0);
  const stickRef = React.useRef(true); // follow new messages while the reader is at the bottom
  const restoreRef = React.useRef<number | null>(null); // keep position when older messages load
  const onChangedRef = React.useRef(onChanged);
  onChangedRef.current = onChanged;

  React.useEffect(() => {
    if (!conversationId) return;
    let cancelled = false;
    const read = () => dm(`conversations/${conversationId}/read`, { method: "POST" }).then(() => onChangedRef.current()).catch(() => {});

    dm<ConversationPage>(`conversations/${conversationId}/messages`)
      .then(({ messages: ms, has_more, ...m }) => {
        if (cancelled) return;
        setMeta(m);
        setMessages(ms);
        setHasMore(has_more);
        lastIdRef.current = ms.at(-1)?.id ?? 0;
        read();
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e instanceof DmError && e.status === 404 ? "This chat isn't available." : "Couldn't load this chat.");
      })
      .finally(() => !cancelled && setLoading(false));

    const tick = async () => {
      if (document.hidden) return;
      try {
        const { messages: fresh, ...m } = await dm<ConversationPage>(
          `conversations/${conversationId}/messages?after=${lastIdRef.current}`,
        );
        if (cancelled) return;
        setMeta(m);
        if (fresh.length) {
          setMessages((prev) => mergeById(prev, fresh));
          lastIdRef.current = Math.max(lastIdRef.current, fresh[fresh.length - 1].id);
          if (fresh.some((x) => !x.from_me)) read();
        }
      } catch { /* try again next tick */ }
    };
    const t = setInterval(tick, POLL_MS);
    return () => { cancelled = true; clearInterval(t); };
  }, [conversationId]);

  React.useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (restoreRef.current !== null) {
      el.scrollTop = el.scrollHeight - restoreRef.current;
      restoreRef.current = null;
    } else if (stickRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, loading]);

  const loadEarlier = async () => {
    if (!conversationId || !messages[0]) return;
    try {
      const p = await dm<ConversationPage>(`conversations/${conversationId}/messages?before=${messages[0].id}`);
      const el = scrollRef.current;
      if (el) restoreRef.current = el.scrollHeight - el.scrollTop;
      setMessages((prev) => mergeById(p.messages, prev));
      setHasMore(p.has_more);
    } catch {
      toast.error("Couldn't load earlier messages.");
    }
  };

  const send = async (body: string, attachments: Ref[]) => {
    const target = conversationId ? { conversation_id: conversationId } : { to: [draft!.username] };
    const res = await dm<{ sent?: Message[]; failed?: { username: string; error: string }[] }>("messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...target, body, attachments, client_id: crypto.randomUUID() }),
    });
    const m = res.sent?.[0];
    if (!m) throw new DmError(400, res.failed?.[0]?.error || "Couldn't send.");
    if (!conversationId) return onSent(m.conversation_id);
    stickRef.current = true;
    setMessages((prev) => mergeById(prev, [m]));
    lastIdRef.current = Math.max(lastIdRef.current, m.id);
    // Replying to a request moves it to the inbox (server side); mirror it.
    setMeta((cur) => (cur && cur.state === "request" ? { ...cur, state: "accepted" } : cur));
    onChanged();
  };

  const act = async (fn: () => Promise<unknown>, fail: string) => {
    try { await fn(); } catch { toast.error(fail); }
  };

  const unsend = (id: number) =>
    setConfirm({
      title: "Unsend message?",
      body: "It's removed for both of you.",
      cta: "Unsend",
      run: () => act(async () => {
        await dm(`messages/${id}`, { method: "DELETE" });
        setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, unsent: true, body: "", attachments: [] } : m)));
        onChanged();
      }, "Couldn't unsend."),
    });

  const deleteChat = () =>
    setConfirm({
      title: "Delete this chat?",
      body: "It's removed for you only. If they message again, the chat comes back from that message.",
      cta: "Delete chat",
      run: () => act(async () => {
        await dm(`conversations/${conversationId}`, { method: "DELETE" });
        onGone();
      }, "Couldn't delete the chat."),
    });

  const accept = () => act(async () => {
    await dm(`conversations/${conversationId}/accept`, { method: "POST" });
    setMeta((cur) => (cur ? { ...cur, state: "accepted" } : cur));
    onChanged();
  }, "Couldn't accept.");

  const toggleMute = () => act(async () => {
    const muted = !meta?.muted;
    await dm(`conversations/${conversationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ muted }),
    });
    setMeta((cur) => (cur ? { ...cur, muted } : cur));
    toast.success(muted ? "Muted" : "Unmuted");
    onChanged();
  }, "Couldn't change that.");

  const them = meta?.them ?? draft;
  let lastMineId = 0;
  for (const m of messages) if (m.from_me && !m.unsent) lastMineId = m.id;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* ── Header ── */}
      <div className="flex h-16 flex-none items-center gap-3 border-b border-border px-3 md:px-5">
        <button type="button" onClick={onBack} aria-label="Back to messages" className={cn(iconBtn, "md:hidden")}>
          <ArrowLeft className="size-[18px]" strokeWidth={1.75} />
        </button>
        {them && (
          <Link href={`/u/${them.username}`} className="flex min-w-0 items-center gap-3">
            <Avatar person={them} size={36} />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-semibold tracking-[-0.012em]">{displayName(them)}</span>
              <span className="block truncate text-[13px] text-muted-foreground">
                @{them.username}{meta?.muted ? " · muted" : ""}
              </span>
            </span>
          </Link>
        )}
        {conversationId && meta && (
          <Dropdown.Root className="ml-auto">
            <Dropdown.Trigger aria-label="Chat options" className={iconBtn}>
              <MoreHorizontal className="size-[18px]" strokeWidth={1.75} />
            </Dropdown.Trigger>
            <Dropdown.Popover align="end">
              <Dropdown.Menu>
                <Dropdown.Item label={meta.muted ? "Unmute" : "Mute"} onClick={toggleMute} />
                <Dropdown.Item label="Delete chat" onClick={deleteChat} className="text-destructive" />
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown.Root>
        )}
      </div>

      {meta?.state === "request" && (
        <div className="flex-none border-b border-border bg-secondary/60 px-5 py-4">
          <p className={label}>Message request</p>
          <p className="mt-1 text-sm text-ink-2">
            @{meta.them.username} wants to message you. They won&apos;t see that you&apos;ve read this until you accept.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={accept} className={btnInk}>Accept</button>
            <button type="button" onClick={deleteChat} className={btnLine}>Delete</button>
          </div>
        </div>
      )}

      {/* ── Messages ── */}
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-6"
      >
        {loading ? (
          <p className="py-16 text-center text-sm text-muted-foreground">Loading…</p>
        ) : loadError ? (
          <p className="py-16 text-center text-sm text-muted-foreground">{loadError}</p>
        ) : messages.length === 0 && them ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <Avatar person={them} size={64} />
            <p className="text-[17px] font-semibold tracking-[-0.016em]">{displayName(them)}</p>
            <p className="text-sm text-muted-foreground">Say hi, or send them a book.</p>
            <PrivacyNote className="mt-3" />
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {hasMore && (
              <button type="button" onClick={loadEarlier} className={cn(btnLine, "mx-auto mb-2 h-9")}>
                Load earlier
              </button>
            )}
            {messages.map((m, i) => {
              const prev = messages[i - 1];
              const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
              return (
                <React.Fragment key={m.id}>
                  {newDay && <p className={cn(label, "my-3 text-center")}>{shortTime(m.created_at, true)}</p>}
                  <Bubble m={m} seen={m.id === lastMineId && (meta?.their_last_read_id ?? 0) >= m.id} onUnsend={unsend} />
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      {!loadError && them && <Composer onSend={send} disabled={loading} />}

      <Dialog open={!!confirm} onOpenChange={(v) => !v && setConfirm(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{confirm?.title}</DialogTitle>
            <DialogDescription>{confirm?.body}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button type="button" onClick={() => setConfirm(null)} className={btnLine}>Cancel</button>
            <button
              type="button"
              onClick={() => { confirm?.run(); setConfirm(null); }}
              className="inline-flex h-10 items-center rounded-full bg-destructive px-4 text-sm font-medium text-white"
            >
              {confirm?.cta}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Bubble({ m, seen, onUnsend }: { m: Message; seen: boolean; onUnsend: (id: number) => void }) {
  const atts = m.attachments ?? [];
  return (
    <div className={cn("group flex flex-col gap-1", m.from_me ? "items-end" : "items-start")} title={new Date(m.created_at).toLocaleString()}>
      <div className={cn("flex max-w-[80%] items-center gap-1", m.from_me && "flex-row-reverse")}>
        <div className={cn("flex min-w-0 flex-col gap-1.5", m.from_me ? "items-end" : "items-start")}>
          {m.unsent ? (
            <p className="rounded-[18px] px-3.5 py-2 text-sm italic text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">
              Message unsent
            </p>
          ) : (
            <>
              {atts.map((a, i) => <AttachmentCard key={`${a.kind}-${a.ref_id}-${i}`} a={a} />)}
              {m.body && (
                <p
                  className={cn(
                    "whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2 text-[15px] leading-[1.45]",
                    m.from_me ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground",
                  )}
                >
                  {m.body}
                </p>
              )}
            </>
          )}
        </div>
        {m.from_me && !m.unsent && (
          <Dropdown.Root>
            <Dropdown.Trigger
              aria-label="Message options"
              className="opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
            >
              <MoreHorizontal className="size-4 text-muted-foreground" />
            </Dropdown.Trigger>
            <Dropdown.Popover align="end">
              <Dropdown.Menu>
                <Dropdown.Item label="Unsend" onClick={() => onUnsend(m.id)} />
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown.Root>
        )}
      </div>
      {seen && <span className="px-1 text-[12px] text-muted-foreground">Seen</span>}
    </div>
  );
}

// ── Composer ────────────────────────────────────────────────────────────────

/** Photos go up as ≤2048px JPEG, as the API asks; that also keeps them under Vercel's body cap. */
async function toJpeg(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/jpeg", 0.86),
  );
}

type Panel = "gifs" | "stickers" | "book" | null;

function Composer({ onSend, disabled }: { onSend: (body: string, attachments: Ref[]) => Promise<void>; disabled?: boolean }) {
  const [body, setBody] = React.useState("");
  const [pending, setPending] = React.useState<Pending[]>([]);
  const [uploading, setUploading] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [panel, setPanel] = React.useState<Panel>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const taRef = React.useRef<HTMLTextAreaElement>(null);

  const canSend = (body.trim() !== "" || pending.length > 0) && !sending && !uploading && !disabled;

  const resize = () => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  const submit = async () => {
    if (!canSend) return;
    setSending(true);
    try {
      await onSend(body.trim(), pending.map(({ kind, ref_id }) => ({ kind, ref_id })));
      setBody("");
      setPending([]);
      requestAnimationFrame(resize);
    } catch (e) {
      toast.error(sendError(e));
    } finally {
      setSending(false);
    }
  };

  // GIFs and stickers send the moment they're picked, on their own.
  const sendNow = async (a: Ref) => {
    setPanel(null);
    setSending(true);
    try { await onSend("", [a]); } catch (e) { toast.error(sendError(e)); } finally { setSending(false); }
  };

  const onFile = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("kind", "photo");
      fd.append("file", await toJpeg(file), "photo.jpg");
      const r = await dm<{ ref_id: string; url: string }>("messages/media", { method: "POST", body: fd });
      setPending((p) => [...p, { kind: "photo", ref_id: r.ref_id, preview: r.url }]);
    } catch (e) {
      toast.error(
        e instanceof DmError && e.status === 503 ? "Photo uploads are off right now."
          : e instanceof DmError && e.status === 413 ? "That photo is too big."
          : "Couldn't add that photo.",
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="relative flex-none border-t border-border px-3 pb-3 pt-2 md:px-5">
      {panel && (
        <>
          <button type="button" aria-label="Close" className="fixed inset-0 z-10 cursor-default" onClick={() => setPanel(null)} />
          <div className="absolute bottom-full left-3 right-3 z-20 mb-2 rounded-[18px] bg-popover p-3 shadow-[var(--shadow-pop)] md:left-5 md:right-auto md:w-[380px]">
            {panel === "book" ? (
              <BookPicker
                onPick={(b) => {
                  setPending((p) => [...p, { kind: "book", ref_id: b.id, title: b.title, author: b.author, cover: b.cover }]);
                  setPanel(null);
                  taRef.current?.focus();
                }}
              />
            ) : (
              <GifPicker type={panel} onPick={(id) => sendNow({ kind: panel === "gifs" ? "gif" : "sticker", ref_id: id })} />
            )}
          </div>
        </>
      )}

      {pending.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-2 pt-1">
          {pending.map((p, i) => (
            <div key={`${p.ref_id}-${i}`} className="relative flex flex-none items-center gap-2 rounded-[14px] bg-secondary p-1.5 pr-8">
              {p.kind === "photo" ? (
                // eslint-disable-next-line @next/next/no-img-element -- just-uploaded Cloudinary preview
                <img src={p.preview} alt="Photo to send" className="size-12 rounded-[10px] object-cover" />
              ) : (
                <>
                  <Cover src={p.cover} title={p.title ?? "Book"} author={p.author} sizes="32px" className="w-8" />
                  <span className="max-w-[160px]">
                    <span className="block truncate text-[13px] font-semibold">{p.title}</span>
                    <span className="block truncate text-[12px] text-muted-foreground">{p.author}</span>
                  </span>
                </>
              )}
              <button
                type="button"
                aria-label="Remove"
                onClick={() => setPending((all) => all.filter((_, j) => j !== i))}
                className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-background/90 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-end gap-1">
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        <button type="button" aria-label="Send a book" title="Send a book" onClick={() => setPanel(panel === "book" ? null : "book")} className={iconBtn}>
          <BookOpen className="size-[18px]" strokeWidth={1.75} />
        </button>
        <button type="button" aria-label="Add a photo" title="Photo" disabled={uploading} onClick={() => fileRef.current?.click()} className={iconBtn}>
          <ImagePlus className="size-[18px]" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          aria-label="Send a GIF"
          title="GIF"
          onClick={() => setPanel(panel === "gifs" ? null : "gifs")}
          className={cn(iconBtn, "font-mono text-[11px] font-semibold")}
        >
          GIF
        </button>
        <button type="button" aria-label="Send a sticker" title="Sticker" onClick={() => setPanel(panel === "stickers" ? null : "stickers")} className={iconBtn}>
          <Sticker className="size-[18px]" strokeWidth={1.75} />
        </button>
        <label htmlFor="dm-body" className="sr-only">Message</label>
        <textarea
          id="dm-body"
          ref={taRef}
          rows={1}
          value={body}
          maxLength={2000}
          placeholder={uploading ? "Adding photo…" : "Message…"}
          onChange={(e) => { setBody(e.target.value); resize(); }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          className="max-h-40 min-h-10 flex-1 resize-none rounded-[20px] bg-secondary px-4 py-2 text-[15px] leading-6 outline-none placeholder:text-muted-foreground focus:bg-background focus:shadow-[inset_0_0_0_1.5px_var(--foreground)]"
        />
        <button type="button" aria-label="Send" onClick={submit} disabled={!canSend} className={cn(btnInk, "size-10 flex-none px-0")}>
          <SendHorizontal className="size-[18px]" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}

type Gif = { id: string; url: string; preview_url?: string; width?: number; height?: number };

function GifPicker({ type, onPick }: { type: "gifs" | "stickers"; onPick: (id: string) => void }) {
  const [q, setQ] = React.useState("");
  const [items, setItems] = React.useState<Gif[]>([]);
  const [status, setStatus] = React.useState<"loading" | "ready" | "off" | "error">("loading");

  React.useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      setStatus("loading");
      dm<{ items?: Gif[] }>(`messages/gifs?type=${type}&q=${encodeURIComponent(q.trim())}`)
        .then((r) => { if (!cancelled) { setItems(r.items ?? []); setStatus("ready"); } })
        .catch((e) => !cancelled && setStatus(e instanceof DmError && e.status === 503 ? "off" : "error"));
    }, q ? 300 : 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q, type]);

  return (
    <div className="flex flex-col gap-2">
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={type === "gifs" ? "Search GIFs" : "Search stickers"}
        className="h-10 rounded-full bg-secondary px-4 text-sm outline-none placeholder:text-muted-foreground"
      />
      <div className="grid max-h-72 grid-cols-3 gap-1.5 overflow-y-auto">
        {status === "off" && <p className="col-span-3 py-8 text-center text-sm text-muted-foreground">GIFs are off right now.</p>}
        {status === "error" && <p className="col-span-3 py-8 text-center text-sm text-muted-foreground">Couldn&apos;t load these.</p>}
        {status === "ready" && items.length === 0 && <p className="col-span-3 py-8 text-center text-sm text-muted-foreground">Nothing found.</p>}
        {items.map((g) => (
          <button key={g.id} type="button" onClick={() => onPick(g.id)} className="overflow-hidden rounded-[10px] bg-secondary">
            {/* eslint-disable-next-line @next/next/no-img-element -- GIPHY preview */}
            <img src={g.preview_url || g.url} alt="" loading="lazy" className="aspect-square w-full object-cover" />
          </button>
        ))}
      </div>
      <p className="text-right font-mono text-[10px] uppercase tracking-[0.09em] text-muted-foreground">Powered by GIPHY</p>
    </div>
  );
}

type PickedBook = { id: string; title: string; author: string; cover: string };
type RawBook = {
  id?: string;
  _id?: string;
  title?: string;
  authors?: string[];
  cover?: string;
  imageLinks?: { thumbnail?: string; smallThumbnail?: string };
  volumeInfo?: RawBook;
};

// /api/books/search answers in Google Books shape (items) or ours (books); see search-modal.tsx.
function toBooks(json: { items?: RawBook[]; books?: RawBook[] } | null): PickedBook[] {
  return (json?.items ?? json?.books ?? [])
    .map((it) => {
      const v = it.volumeInfo ?? it;
      return {
        id: String(it._id ?? it.id ?? ""),
        title: v.title ?? "Untitled",
        author: v.authors?.[0] ?? "",
        cover: v.imageLinks?.thumbnail ?? v.imageLinks?.smallThumbnail ?? it.cover ?? "",
      };
    })
    .filter((b) => b.id);
}

function BookPicker({ onPick }: { onPick: (b: PickedBook) => void }) {
  const [q, setQ] = React.useState("");
  const [books, setBooks] = React.useState<PickedBook[]>([]);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (q.trim().length < 2) { setBooks([]); return; }
    let cancelled = false;
    const t = setTimeout(() => {
      setLoading(true);
      fetch(`/api/books/search?q=${encodeURIComponent(q.trim())}&maxResults=8`)
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => !cancelled && setBooks(toBooks(json)))
        .catch(() => !cancelled && setBooks([]))
        .finally(() => !cancelled && setLoading(false));
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q]);

  return (
    <div className="flex flex-col gap-2">
      <p className={label}>Send a book</p>
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search books"
        className="h-10 rounded-full bg-secondary px-4 text-sm outline-none placeholder:text-muted-foreground"
      />
      <div className="flex max-h-72 flex-col overflow-y-auto">
        {loading && <p className="py-6 text-center text-sm text-muted-foreground">Searching…</p>}
        {!loading && q.trim().length >= 2 && books.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">No books found.</p>
        )}
        {books.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => onPick(b)}
            className="flex items-center gap-3 rounded-[12px] p-2 text-left transition-colors hover:bg-secondary"
          >
            <Cover src={b.cover} title={b.title} author={b.author} sizes="36px" className="w-9 flex-none" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{b.title}</span>
              <span className="block truncate text-[13px] text-muted-foreground">{b.author}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
