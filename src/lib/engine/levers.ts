import type { QualityRequirement, QualityTier } from "../types";

/**
 * Order in which levers are applied. Each lever works on the cost left over
 * by the previous one, so savings can never be double-counted.
 *
 *  1. downgrade  - pick the target model first; later levers use ITS prices
 *  2. routing    - alternative to a full downgrade for the same line (take the better one)
 *  3. caching    - on the final model, using that provider's real cache pricing
 *  4. batch      - on the cost remaining after caching
 *  5. committed  - flat 20% off whatever remains (Meterline's assumed discount)
 *
 * Reported savings per lever are the MARGINAL drop at that step, so the
 * per-lever numbers always sum to the total.
 */
export const LEVER_ORDER = [
  "downgrade",
  "routing",
  "caching",
  "batch",
  "committed",
] as const;
export type Lever = (typeof LEVER_ORDER)[number];

/** Meterline's committed-capacity discount, a stated assumption. */
export const COMMITTED_DISCOUNT = 0.2;

/**
 * Committed capacity is a contract, so we only assume one is available once
 * the remaining monthly bill is at least this large. Below it the committed
 * lever reports $0 rather than inventing a discount nobody would be offered.
 */
export const COMMITTED_MIN_MONTHLY_USD = 100;

/**
 * Routing split: 70% of a line's requests go to the cheapest model within one
 * quality tier of the stated requirement; 30% stay on the current model for
 * ambiguous or high-risk requests. Stated in PRICING_SOURCES.md "Assumptions".
 */
export const ROUTING_ROUTED_SHARE = 0.7;

/**
 * Cache write share: of the cacheable (repeated-prefix) tokens, 10% are
 * billed as cache writes and 90% as cache reads (roughly one write per ten
 * requests). At fewer than ten requests for a portion, the write share rises
 * to 1 / requests (at least one write per request) so a single request is
 * never credited with impossible cache hits. Stated in PRICING_SOURCES.md
 * "Assumptions".
 */
export const CACHE_WRITE_SHARE = 0.1;

/**
 * Do not recommend a lever whose monthly saving is below one cent. This
 * suppresses sub-cent "savings" from micro-workloads and from caching at very
 * low request volume, where the cache would never pay back.
 */
export const MIN_LEVER_SAVINGS_USD = 0.01;

/** Show the Meterline CTA once modelled savings reach this many USD/month. */
export const METERLINE_CTA_SAVINGS_USD = 1000;

/**
 * Highest quality tier (numerically) allowed for each quality requirement.
 * Tier 1 = frontier, 2 = strong, 3 = capable, 4 = basic.
 */
export const QUALITY_MAX_TIER: Record<QualityRequirement, QualityTier> = {
  frontier: 1,
  good_enough: 2,
  cheapest: 4,
};

export interface LeverStep {
  lever: Lever;
  costBefore: number;
  costAfter: number;
  savings: number;
  note: string;
}
