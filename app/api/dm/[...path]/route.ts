import { NextRequest, NextResponse } from "next/server";
import { goFetchAuthed } from "@/lib/api/endpoints";

/**
 * Browser → Go proxy for DMs: /api/dm/<rest> → /api/v1/<rest>, with the
 * Bearer token from the httpOnly cookie. Contract: paperboxd-backend
 * MOBILE_API.md §3.13 and docs/MESSAGES.md.
 *
 * Only /messages/* and /conversations/* pass, and dot segments are refused,
 * so this can't be turned into a proxy for every backend route.
 *
 * ponytail: bodies are buffered, and Vercel caps a request at 4.5 MB, so the
 * client downsizes photos and doesn't upload videos. Direct-to-Go uploads
 * (needs a token the browser can read) if web video matters.
 */
const ALLOWED_ROOTS = new Set(["messages", "conversations"]);

async function proxy(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (!ALLOWED_ROOTS.has(path[0]) || path.some((s) => s === "" || s === "." || s === "..")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const hasBody = req.method === "POST" || req.method === "PATCH";
  const { data, status } = await goFetchAuthed(
    `/api/v1/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`,
    {
      method: req.method,
      body: hasBody ? await req.arrayBuffer() : undefined,
      // Multipart uploads need their boundary passed through untouched.
      headers: { "Content-Type": req.headers.get("content-type") ?? "application/json" },
    },
  );

  if (status === 204) return new NextResponse(null, { status: 204 });
  return NextResponse.json(data ?? {}, { status });
}

export { proxy as GET, proxy as POST, proxy as PATCH, proxy as DELETE };
