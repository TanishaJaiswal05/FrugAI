import { NextResponse } from "next/server";

/**
 * POST /api/intake  { description: string }
 * TODO (Day 4): rate limit -> length check -> spend-cap check -> LLM call with
 * JSON output -> parseIntakeOutput() -> respond.
 * Contract: on ANY failure respond { ok: false, fallback: "manual", message }
 * so the client shows the manual form. The app must work with AI off.
 */
export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      fallback: "manual",
      message: "AI intake is not enabled yet. Please use the manual form.",
    },
    { status: 501 },
  );
}
