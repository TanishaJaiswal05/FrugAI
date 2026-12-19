import type { ModelPricing, WorkloadLine } from "../types";

const TOKENS_PER_MILLION = 1_000_000;

/** USD for a token count at a per-1M-token price. */
export function tokenCost(tokens: number, pricePerMTok: number): number {
  return (tokens / TOKENS_PER_MILLION) * pricePerMTok;
}

/**
 * Baseline monthly cost of a line on a given model: list price, no levers.
 * Pure and deterministic. No AI is involved anywhere in cost calculation.
 */
export function baselineMonthlyCost(
  line: Pick<
    WorkloadLine,
    "requestsPerMonth" | "avgInputTokens" | "avgOutputTokens"
  >,
  model: Pick<ModelPricing, "inputPerMTok" | "outputPerMTok">,
): number {
  const input = tokenCost(
    line.requestsPerMonth * line.avgInputTokens,
    model.inputPerMTok,
  );
  const output = tokenCost(
    line.requestsPerMonth * line.avgOutputTokens,
    model.outputPerMTok,
  );
  return input + output;
}
