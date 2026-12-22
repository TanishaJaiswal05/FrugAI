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
 * Conservative worst-case input estimate.
 *
 * Byte-level BPE tokenizers never emit more tokens than there are UTF-8 bytes
 * in the text, so using the UTF-8 byte length (plus chat framing) covers
 * English, code, dense/non-English scripts and emoji without relying on a
 * chars-per-token average. The estimate can over-reserve for plain English;
 * that only pauses AI intake earlier, never under-counts spend.
 */
export function estimateInputTokens(system: string, user: string): number {
  const bytes = new TextEncoder().encode(system + user).byteLength;
  return bytes + 32;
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
