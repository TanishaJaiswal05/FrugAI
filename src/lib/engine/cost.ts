import type { ModelPricing, WorkloadLine } from "../types";
import { CACHE_WRITE_SHARE } from "./levers";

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

/**
 * Cost of serving `share` (0..1) of a line's requests on one model AFTER
 * prompt caching, using that model's own cache read/write prices.
 *
 * - No cached-input price (cacheReadPerMTok === null): caching is unavailable
 *   and the full input is billed at list price.
 * - No separate write fee (cacheWritePerMTok === null): every cached token is
 *   billed at the cache-read price.
 * - Separate write fee: 10% of cacheable tokens are billed as writes and 90%
 *   as reads (CACHE_WRITE_SHARE, stated in PRICING_SOURCES.md).
 */
export function cachedMonthlyCost(
  line: Pick<
    WorkloadLine,
    | "requestsPerMonth"
    | "avgInputTokens"
    | "avgOutputTokens"
    | "repeatedPrefixShare"
  >,
  model: Pick<
    ModelPricing,
    | "inputPerMTok"
    | "outputPerMTok"
    | "cacheReadPerMTok"
    | "cacheWritePerMTok"
  >,
  share = 1,
  cacheWriteShare = CACHE_WRITE_SHARE,
): number {
  const requests = line.requestsPerMonth * share;
  const inputTokens = requests * line.avgInputTokens;
  const outputCost = tokenCost(
    requests * line.avgOutputTokens,
    model.outputPerMTok,
  );

  const cacheableShare = clamp01(line.repeatedPrefixShare);
  if (
    model.cacheReadPerMTok == null ||
    cacheableShare <= 0 ||
    inputTokens <= 0
  ) {
    return tokenCost(inputTokens, model.inputPerMTok) + outputCost;
  }

  const cachedTokens = inputTokens * cacheableShare;
  const uncachedTokens = inputTokens - cachedTokens;
  let cachedCost: number;

  if (model.cacheWritePerMTok == null) {
    cachedCost = tokenCost(cachedTokens, model.cacheReadPerMTok);
  } else {
    const writeTokens = cachedTokens * clamp01(cacheWriteShare);
    cachedCost =
      tokenCost(writeTokens, model.cacheWritePerMTok) +
      tokenCost(cachedTokens - writeTokens, model.cacheReadPerMTok);
  }

  return (
    tokenCost(uncachedTokens, model.inputPerMTok) + cachedCost + outputCost
  );
}

/**
 * Batch discount on the batchable share of a portion's cost. `cost` MUST be
 * the cost AFTER caching for the same portion, so the two levers compound
 * instead of being added independently.
 */
export function batchMonthlyCost(
  cost: number,
  model: Pick<ModelPricing, "batchDiscount">,
  batchableShare: number,
): number {
  if (model.batchDiscount == null || batchableShare <= 0) return cost;
  const batchable = cost * clamp01(batchableShare);
  const rest = cost - batchable;
  return rest + batchable * (1 - model.batchDiscount);
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
