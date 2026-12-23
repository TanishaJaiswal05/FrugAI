import { describe, expect, it } from "vitest";
import { maxDuration } from "@/app/api/intake/route";
import { LIMITS } from "@/lib/guards/limits";

describe("POST /api/intake route config", () => {
  it("leaves headroom after the LLM timeout for a clean manual fallback", () => {
    expect(maxDuration).toBeGreaterThanOrEqual(LIMITS.llmTimeoutMs / 1000 + 5);
  });
});
