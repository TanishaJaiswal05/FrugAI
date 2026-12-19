import { describe, expect, it } from "vitest";
import { baselineMonthlyCost, tokenCost } from "@/lib/engine";

// Fixture prices for testing arithmetic only. NOT real provider prices.
const model = { inputPerMTok: 2, outputPerMTok: 10 };

describe("baseline cost", () => {
  it("prices tokens per million", () => {
    expect(tokenCost(1_000_000, 2)).toBe(2);
    expect(tokenCost(500_000, 2)).toBe(1);
  });

  it("computes input plus output cost per month", () => {
    // 1,000 requests x 2,000 in = 2M in -> $4; x 500 out = 0.5M out -> $5
    const cost = baselineMonthlyCost(
      { requestsPerMonth: 1_000, avgInputTokens: 2_000, avgOutputTokens: 500 },
      model,
    );
    expect(cost).toBeCloseTo(9, 10);
  });

  it("returns zero for zero requests", () => {
    expect(
      baselineMonthlyCost(
        { requestsPerMonth: 0, avgInputTokens: 2_000, avgOutputTokens: 500 },
        model,
      ),
    ).toBe(0);
  });
});
