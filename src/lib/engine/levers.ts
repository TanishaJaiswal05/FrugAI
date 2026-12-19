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

export interface LeverStep {
  lever: Lever;
  costBefore: number;
  costAfter: number;
  savings: number;
  note: string;
}
