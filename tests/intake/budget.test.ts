import { describe, expect, it } from "vitest";
import { LIMITS } from "@/lib/guards/limits";
import {
  estimateInputTokens,
  usageCostMicroUsd,
  worstCaseCostMicroUsd,
} from "@/lib/intake/budget";
import type { IntakePricing } from "@/lib/intake/config";

const PRICING: IntakePricing = {
  inputPerMTok: 0.3,
  outputPerMTok: 1.2,
  sourceUrl: "https://example.com/official-pricing",
  checkedOn: "2026-12-21",
};

const encoder = new TextEncoder();

describe("intake budget maths", () => {
  it("estimates input tokens from UTF-8 bytes plus chat framing", () => {
    expect(estimateInputTokens("ab", "cd")).toBe(encoder.encode("abcd").length + 32);
    expect(estimateInputTokens("漢字", "😀")).toBe(
      encoder.encode("漢字😀").length + 32,
    );
    // Dense scripts/emoji reserve far more than the old chars/3 heuristic.
    const dense = "漢".repeat(100);
    expect(estimateInputTokens("", dense)).toBeGreaterThan(dense.length);
  });

  it("reserves estimated input tokens plus the full output cap", () => {
    const prompt = { system: "system prompt", user: "user description" };
    const inputTokens = estimateInputTokens(prompt.system, prompt.user);
    const expected = Math.ceil(
      inputTokens * PRICING.inputPerMTok +
        LIMITS.maxOutputTokens * PRICING.outputPerMTok,
    );

    expect(worstCaseCostMicroUsd(prompt, PRICING)).toBe(expected);
    expect(worstCaseCostMicroUsd(prompt, PRICING)).toBeGreaterThanOrEqual(
      Math.ceil(LIMITS.maxOutputTokens * PRICING.outputPerMTok),
    );
  });

  it("prices reported usage in micro-USD", () => {
    expect(
      usageCostMicroUsd({ inputTokens: 1_000, outputTokens: 100 }, PRICING),
    ).toBe(420);
  });
});
