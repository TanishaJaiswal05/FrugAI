import type { ModelPricing } from "../types";

/**
 * SINGLE SOURCE OF TRUTH for prices. Every entry must also appear in
 * PRICING_SOURCES.md with the official URL and the date you checked it.
 *
 * TODO (Day 1): fill from OFFICIAL pricing pages only. Needs, per provider,
 * a flagship, a mid-tier and a small model, for these providers:
 * OpenAI, Anthropic, Google, Mistral, DeepSeek, one hosted open-weight model.
 *
 * Example shape (values are placeholders, NOT real prices):
 * {
 *   id: "provider-model-name",
 *   provider: "openai",
 *   displayName: "Model name",
 *   size: "flagship",
 *   inputPerMTok: 0,
 *   outputPerMTok: 0,
 *   cacheWritePerMTok: null,
 *   cacheReadPerMTok: null,
 *   batchDiscount: null,
 *   pricingUrl: "https://...",
 *   checkedOn: "YYYY-MM-DD",
 * }
 */
export const MODELS: ModelPricing[] = [];

export function getModel(id: string): ModelPricing | undefined {
  return MODELS.find((m) => m.id === id);
}
