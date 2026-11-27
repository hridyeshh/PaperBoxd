import { NextRequest, NextResponse } from "next/server";
import { bookshelfApi, goFetchAuthed } from "@/lib/api/endpoints";
import { cookies } from "next/headers";
import { extractGoError } from "@/lib/api/error";

/**
 * GET /api/users/[username]/reading-progress?bookId=...
 * Pages read for one book, from Go's per-book progress (any status, any book id form).
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const cookieStore = await cookies();
    if (!cookieStore.get("pb_access_token")?.value) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { username } = await context.params;
    const bookId = request.nextUrl.searchParams.get("bookId");
    if (!username || !bookId) {
      return NextResponse.json({ error: "Username and bookId are required" }, { status: 400 });
    }

    const { data, status } = await goFetchAuthed(
      `/api/v1/users/${encodeURIComponent(username)}/bookshelf/${encodeURIComponent(bookId)}/progress`,
    );
    if (status >= 400) {
      return NextResponse.json({ error: extractGoError(data, "Failed to get reading progress") }, { status });
    }
    const p = data as { current_page?: number | null; started_at?: string | null };
    // startedAt feeds the finish dialog's month strip.
    return NextResponse.json({ pagesRead: typeof p.current_page === "number" ? p.current_page : 0, startedAt: p.started_at ?? null });
  } catch (error: unknown) {
    console.error("Get reading progress error:", error);
    return NextResponse.json(
      {
        error: "Failed to get reading progress",
        details: error instanceof Error ? error.message : "Unknown",
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/users/[username]/reading-progress
 * Body: { bookId: string, pagesRead: number }
 * Proxies to Go PUT .../bookshelf/:bookId/progress (current_page).
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const cookieStore = await cookies();
    if (!cookieStore.get("pb_access_token")?.value) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { username } = await context.params;
    const body = await request.json();
    const bookId = body.bookId ?? body.book_id;
    const pagesRead = body.pagesRead;

    if (!username || !bookId || pagesRead === undefined) {
      return NextResponse.json(
        { error: "Username, bookId, and pagesRead are required" },
        { status: 400 }
      );
    }

    if (typeof pagesRead !== "number" || pagesRead < 0 || !Number.isFinite(pagesRead)) {
      return NextResponse.json({ error: "pagesRead must be a non-negative number" }, { status: 400 });
    }

    const currentPage = Math.floor(pagesRead);
    const { data, status } = await bookshelfApi.updateProgress(username, String(bookId), {
      current_page: currentPage,
    });

    if (status >= 400) {
      const err = data as { error?: { message?: string }; message?: string };
      return NextResponse.json(
        { error: extractGoError(err, "Failed to update progress") },
        { status }
      );
    }

    const row = data as { current_page?: number | null; total_pages?: number | null };
    const resolvedPages =
      typeof row?.current_page === "number" ? row.current_page : currentPage;
    const totalPages = typeof row?.total_pages === "number" ? row.total_pages : 0;

    // No streak bookkeeping here: the Go progress call above already awarded
    // read_progress XP, which advances the streak for every platform at once.
    return NextResponse.json({
      success: true,
      pagesRead: resolvedPages,
      totalPages,
      // Go shelves the book as read once the last page is logged.
      isComplete: totalPages > 0 && resolvedPages >= totalPages,
    });
  } catch (error: unknown) {
    console.error("Update reading progress error:", error);
    return NextResponse.json(
      {
        error: "Failed to update reading progress",
        details: error instanceof Error ? error.message : "Unknown",
      },
      { status: 500 }
    );
  }
}
