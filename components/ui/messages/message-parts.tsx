"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { Cover } from "@/components/ui/shared/cover";
import { cn, DEFAULT_AVATAR } from "@/lib/utils";

// Shapes from paperboxd-backend MOBILE_API.md §3.13.
export type Person = { user_id: string; username: string; name: string; avatar_url?: string | null };
export type Snapshot = Record<string, unknown>;
export type Attachment = { kind: string; ref_id: string; snapshot?: Snapshot | null };
export type Message = {
  id: number;
  conversation_id: string;
  from_me: boolean;
  body: string;
  created_at: string;
  unsent: boolean;
  attachments: Attachment[] | null;
};
export type ConversationSummary = {
  id: string;
  state: "accepted" | "request";
  muted: boolean;
  them: Person;
  last_message: { text: string; from_me: boolean; created_at: string };
  unread_count: number;
};
export type ConversationPage = {
  id: string;
  state: "accepted" | "request";
  muted: boolean;
  them: Person;
  their_last_read_id: number;
  messages: Message[];
  has_more: boolean;
};

export class DmError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** fetch through /api/dm (app/api/dm/[...path]/route.ts). Throws DmError on non-2xx. */
export async function dm<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/dm/${path}`, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg = typeof body?.error === "string" ? body.error : body?.error?.message ?? body?.message;
    throw new DmError(res.status, msg || "Something went wrong");
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Fired after the inbox reads or changes a chat, so the top-bar badge refetches now, not in 30s. */
export const INBOX_CHANGED = "pb:inbox-changed";

export const displayName = (p: Person) => p.name || p.username;

/** Required before launch (paperboxd-backend docs/MESSAGES.md, "Privacy policy"). */
export function PrivacyNote({ className }: { className?: string }) {
  return (
    <p className={cn("max-w-sm text-[12.5px] leading-snug text-muted-foreground", className)}>
      Messages are stored on Paperboxd&apos;s servers and aren&apos;t end-to-end encrypted. They&apos;re deleted with
      your account.{" "}
      <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">Privacy policy</Link>
    </p>
  );
}

export function Avatar({ person, size = 32, className }: { person: Person; size?: number; className?: string }) {
  return (
    <Image
      src={person.avatar_url || DEFAULT_AVATAR}
      alt=""
      width={size}
      height={size}
      unoptimized
      className={cn("flex-none rounded-full object-cover bg-secondary", className)}
      style={{ width: size, height: size }}
    />
  );
}

/** "14:05", "Yesterday", "Mon", "12 Mar" — inbox rows and day dividers. */
export function shortTime(iso: string, divider = false) {
  const d = new Date(iso);
  const now = new Date();
  const days = Math.floor((startOfDay(now) - startOfDay(d)) / 86_400_000);
  const clock = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (days === 0) return divider ? "Today" : clock;
  if (days === 1) return "Yesterday";
  if (days < 7) return d.toLocaleDateString([], { weekday: "short" });
  return d.toLocaleDateString([], { day: "numeric", month: "short", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
}
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

const str = (s: Snapshot | null | undefined, k: string) => (typeof s?.[k] === "string" ? (s[k] as string) : "");
const num = (s: Snapshot | null | undefined, k: string) => (typeof s?.[k] === "number" ? (s[k] as number) : null);

const label = "font-mono text-[10.5px] font-medium uppercase tracking-[0.09em] text-muted-foreground";
const card = "flex w-[280px] max-w-full gap-3 rounded-[18px] bg-card p-3 text-left text-foreground shadow-[0_0_0_1px_var(--border)] transition-shadow hover:shadow-[0_0_0_1px_var(--input),var(--shadow-cover)]";

/** One attachment, drawn from the server-built snapshot. Tapping opens the live object. */
export function AttachmentCard({ a }: { a: Attachment }) {
  const s = a.snapshot;
  switch (a.kind) {
    case "book": {
      const authors = Array.isArray(s?.authors) ? (s.authors as string[]).join(", ") : "";
      return (
        <Link href={`/b/${str(s, "slug") || a.ref_id}`} className={cn(card, "pb-cover-lift")}>
          <Cover src={str(s, "cover_url")} title={str(s, "title") || "Book"} author={authors} sizes="56px" className="w-14 flex-none" />
          <span className="flex min-w-0 flex-col gap-1">
            <span className={label}>Book</span>
            <span className="line-clamp-2 text-sm font-semibold leading-snug tracking-[-0.012em]">{str(s, "title")}</span>
            {authors && <span className="truncate text-[13px] text-muted-foreground">by {authors}</span>}
          </span>
        </Link>
      );
    }
    case "list": {
      const covers = Array.isArray(s?.covers) ? (s.covers as string[]).slice(0, 3) : [];
      const n = num(s, "book_count") ?? 0;
      return (
        <Link href={`/u/${str(s, "owner_username")}/lists/${a.ref_id}`} className={card}>
          <span className="flex flex-none -space-x-5">
            {covers.map((c, i) => (
              <Cover key={i} src={c} title={str(s, "title")} sizes="40px" className="w-10" />
            ))}
          </span>
          <span className="flex min-w-0 flex-col gap-1">
            <span className={label}>List · {n} {n === 1 ? "book" : "books"}</span>
            <span className="truncate text-sm font-semibold">{str(s, "title")}</span>
            <span className="truncate text-[13px] text-muted-foreground">@{str(s, "owner_username")}</span>
          </span>
        </Link>
      );
    }
    case "thought":
      return (
        <Link href={str(s, "book_id") ? `/b/${str(s, "book_id")}` : `/u/${str(s, "author_username")}`} className={card}>
          {str(s, "book_cover_url") && <Cover src={str(s, "book_cover_url")} title={str(s, "book_title")} sizes="40px" className="w-10 flex-none" />}
          <span className="flex min-w-0 flex-col gap-1">
            <span className={label}>Thought · @{str(s, "author_username")}</span>
            <span className="line-clamp-3 text-sm leading-snug text-ink-2">“{str(s, "excerpt")}”</span>
            {str(s, "book_title") && <span className="truncate text-[13px] text-muted-foreground">{str(s, "book_title")}</span>}
          </span>
        </Link>
      );
    case "profile": {
      const p: Person = { user_id: a.ref_id, username: str(s, "username"), name: str(s, "name"), avatar_url: str(s, "avatar_url") };
      return (
        <Link href={`/u/${p.username}`} className={cn(card, "items-center")}>
          <Avatar person={p} size={44} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold">{displayName(p)}</span>
            <span className="truncate text-[13px] text-muted-foreground">@{p.username}</span>
          </span>
        </Link>
      );
    }
    case "fusion": {
      const readers = Array.isArray(s?.readers) ? (s.readers as Snapshot[]) : [];
      const score = num(s, "score");
      return (
        // No web page shows a Fusion by id yet (only /fusion/[token] invites), so no link.
        <div className={cn(card, "flex-col gap-1 hover:shadow-[0_0_0_1px_var(--border)]")}>
          <span className={label}>Taste Fusion</span>
          <span className="text-sm font-semibold">{readers.map((r) => str(r, "name") || `@${str(r, "username")}`).join(" × ")}</span>
          <span className="text-[13px] text-muted-foreground">
            {score === null ? "Two tastes. One discovery." : `${Math.round(score)}% match`} · open it in the app
          </span>
        </div>
      );
    }
    case "photo":
    case "gif":
    case "sticker": {
      const w = num(s, "width") ?? 280;
      const h = num(s, "height") ?? 280;
      return (
        // eslint-disable-next-line @next/next/no-img-element -- remote Cloudinary/GIPHY media at its own size
        <img
          src={str(s, "url") || str(s, "preview_url")}
          alt={a.kind === "photo" ? "Photo" : a.kind === "gif" ? "GIF" : "Sticker"}
          width={w}
          height={h}
          loading="lazy"
          className={cn("h-auto max-h-[320px] w-auto max-w-[280px] object-contain", a.kind !== "sticker" && "rounded-[18px] bg-secondary")}
        />
      );
    }
    case "video":
      return (
        <video
          src={str(s, "url")}
          poster={str(s, "poster_url") || undefined}
          controls
          preload="metadata"
          className="max-h-[320px] max-w-[280px] rounded-[18px] bg-secondary"
        />
      );
    default:
      return <span className={cn(card, "text-sm text-muted-foreground")}>Unsupported card</span>;
  }
}
