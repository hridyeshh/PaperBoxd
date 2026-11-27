import { NextRequest, NextResponse } from "next/server";
import { goFetchAuthed } from "@/lib/api/endpoints";
import { extractGoError } from "@/lib/api/error";

/**
 * POST /api/users/set-username  { username, name? }
 *
 * Claims a handle (and display name) in one PATCH to Go's /api/mobile/users/me,
 * the endpoint iOS onboarding uses: it applies the same 3–50 [a-z0-9_-] rule as
 * sign-up (PATCH /users/:username allows only 3–30 [a-z0-9_]), keeping your own
 * handle is fine, and it isn't addressed by a possibly stale username.
 */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const { username, name } = body as { username?: string; name?: string };

  if (!username) {
    return NextResponse.json({ error: "Username is required" }, { status: 400 });
  }

  const patch: Record<string, string> = { username };
  if (typeof name === "string") patch.name = name;

  const { data, status } = await goFetchAuthed("/api/mobile/users/me", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });

  if (status === 409) {
    return NextResponse.json({ error: "Username is already taken" }, { status: 409 });
  }
  if (status >= 400) {
    return NextResponse.json({ error: extractGoError(data, "Failed to set username") }, { status });
  }

  const updated = (data as { user?: { username?: string } }).user;
  return NextResponse.json({
    message: "Username set successfully",
    username: updated?.username ?? username.toLowerCase(),
  });
}
