import { LIMITS } from "../guards/limits";
import type { LlmUsage } from "./client";
import type { IntakePricing } from "./config";

/**
 * Budget maths for one intake call.
 *
 * A price is USD per 1M tokens, so the micro-USD cost of N tokens is exactly
 * N * pricePerMTok. Everything here rounds up: the reservation must be a
 * worst case, never an optimistic guess.
 */

/**
 * Deliberately conservative: English averages roughly 4 characters per token,
 * so dividing by 3 overestimates input tokens. The extra 16 covers chat
 * message framing.
 */
export function estimateInputTokens(system: string, user: string): number {
  return Math.ceil((system.length + user.length) / 3) + 16;
}

/** Worst-case cost of one call: estimated input plus the full output cap. */
export function worstCaseCostMicroUsd(
  prompt: { system: string; user: string },
  pricing: IntakePricing,
): number {
  const inputTokens = estimateInputTokens(prompt.system, prompt.user);
  return Math.ceil(
    inputTokens * pricing.inputPerMTok +
      LIMITS.maxOutputTokens * pricing.outputPerMTok,
  );
}

/** Actual cost from provider-reported usage. */
export function usageCostMicroUsd(
  usage: LlmUsage,
  pricing: IntakePricing,
): number {
  return Math.ceil(
    usage.inputTokens * pricing.inputPerMTok +
      usage.outputTokens * pricing.outputPerMTok,
  );
}
