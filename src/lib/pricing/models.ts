import type { ModelPricing } from "../types";

/**
 * SINGLE SOURCE OF TRUTH for prices. Every entry here is also listed in
 * PRICING_SOURCES.md with the official URL and the date it was checked.
 *
 * All prices are USD per 1M tokens, standard (synchronous) tier, global
 * endpoint, standard-length context. Deliberately NOT modelled (see
 * PRICING_SOURCES.md "Simplifications"): long-context surcharges, priority/fast
 * tiers, regional-endpoint uplifts, DeepSeek off-peak discount, promotions.
 *
 * Field conventions:
 * - cacheWritePerMTok: shortest standard TTL where a write is billed separately
 *   (OpenAI 30m, Anthropic 5m). null = no separate write fee.
 * - cacheReadPerMTok: null = provider lists no cached-input price.
 * - batchDiscount: fraction off list price (0.5 = 50% off). null = no batch
 *   discount that can be stated as a number from the official page.
 * - `id` is an internal slug, not necessarily the provider's API model string.
 */
export const MODELS: ModelPricing[] = [
  // --- OpenAI (short context, <= 272K input tokens) ---
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    displayName: "GPT-6.3 Astra",
    size: "flagship",
    inputPerMTok: 8.0,
    outputPerMTok: 40.0,
    cacheWritePerMTok: 10.0, // 30m write; 12h write is $20.00
    cacheReadPerMTok: 0.4,
    batchDiscount: 0.5, // $4.00 / $20.00
    pricingUrl: "https://developers.openai.com/api/docs/pricing",
    checkedOn: "2026-12-24",
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    displayName: "GPT-6.2 Sol",
    size: "mid",
    inputPerMTok: 2.0,
    outputPerMTok: 10.0,
    cacheWritePerMTok: 2.5, // 30m write; 12h write is $5.00
    cacheReadPerMTok: 0.1,
    batchDiscount: 0.5, // $1.00 / $5.00
    pricingUrl: "https://developers.openai.com/api/docs/pricing",
    checkedOn: "2026-12-24",
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    displayName: "GPT-6 Luna",
    size: "small",
    inputPerMTok: 0.1,
    outputPerMTok: 0.5,
    cacheWritePerMTok: 0.125, // 30m write; 12h write is $0.25
    cacheReadPerMTok: 0.01,
    batchDiscount: 0.5, // $0.05 / $0.25
    pricingUrl: "https://developers.openai.com/api/docs/pricing",
    checkedOn: "2026-12-24",
  },

  // --- Anthropic (1M context at standard price, except Haiku 5.5) ---
  {
    id: "claude-fable-5-2",
    provider: "anthropic",
    displayName: "Claude Fable 5.2",
    size: "flagship",
    inputPerMTok: 8.0,
    outputPerMTok: 40.0,
    cacheWritePerMTok: 10.0, // 5m write; 1h write is $16.00
    cacheReadPerMTok: 0.2,
    batchDiscount: 0.5, // $4.00 / $20.00
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedOn: "2026-12-24",
  },
  {
    id: "claude-opus-5-6",
    provider: "anthropic",
    displayName: "Claude Opus 5.6",
    size: "flagship",
    inputPerMTok: 4.0,
    outputPerMTok: 20.0,
    cacheWritePerMTok: 5.0, // 5m write; 1h write is $8.00
    cacheReadPerMTok: 0.2,
    batchDiscount: 0.5, // $2.00 / $10.00
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedOn: "2026-12-24",
  },
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    displayName: "Claude Opus 5.5",
    size: "flagship",
    inputPerMTok: 4.0,
    outputPerMTok: 20.0,
    cacheWritePerMTok: 5.0, // 5m write; 1h write is $8.00
    cacheReadPerMTok: 0.2,
    batchDiscount: 0.5, // $2.00 / $10.00
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedOn: "2026-12-24",
  },
  {
    id: "claude-sonnet-5-6",
    provider: "anthropic",
    displayName: "Claude Sonnet 5.6",
    size: "mid",
    inputPerMTok: 2.0,
    outputPerMTok: 10.0,
    cacheWritePerMTok: 2.5, // 5m write; 1h write is $4.00
    cacheReadPerMTok: 0.1,
    batchDiscount: 0.5, // $1.00 / $5.00
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedOn: "2026-12-24",
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    displayName: "Claude Sonnet 5.5",
    size: "mid",
    inputPerMTok: 2.0,
    outputPerMTok: 10.0,
    cacheWritePerMTok: 2.5, // 5m write; 1h write is $4.00
    cacheReadPerMTok: 0.1,
    batchDiscount: 0.5, // $1.00 / $5.00
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedOn: "2026-12-24",
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    displayName: "Claude Haiku 5.5",
    size: "small",
    // Prompts <= 100K tokens. Over 100K: $0.50 input / $2.50 output.
    inputPerMTok: 0.1,
    outputPerMTok: 0.5,
    cacheWritePerMTok: 0.125, // 5m write; 1h write is $0.20
    cacheReadPerMTok: 0.01,
    batchDiscount: 0.5, // $0.05 / $0.25 (<= 100K)
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedOn: "2026-12-24",
  },

  // --- Google Gemini (Cloud Model Garden, global endpoint, <= 200K context) ---
  // Implicit caching has no write fee; explicit caching also bills storage per
  // token-hour, which is not modelled.
  {
    id: "gemini-4-argon",
    provider: "google",
    displayName: "Gemini 4 Argon",
    size: "flagship",
    // Standard list price from 2026-12-01 (a 50% promo ended 2026-11-30).
    inputPerMTok: 4.0,
    outputPerMTok: 20.0,
    cacheWritePerMTok: null,
    cacheReadPerMTok: 0.2,
    batchDiscount: 0.5, // $2.00 / $10.00 (Flex/Batch)
    pricingUrl: "https://cloud.google.com/model-garden/pricing",
    checkedOn: "2026-12-24",
  },
  {
    id: "gemini-3.1-pro-preview",
    provider: "google",
    displayName: "Gemini 3.1 Pro Preview",
    size: "flagship", // older, cheaper flagship-class option; still a Preview model
    inputPerMTok: 2.0,
    outputPerMTok: 12.0,
    cacheWritePerMTok: null,
    cacheReadPerMTok: 0.2,
    batchDiscount: 0.5, // $1.00 / $6.00
    pricingUrl: "https://cloud.google.com/model-garden/pricing",
    checkedOn: "2026-12-24",
  },
  {
    id: "gemini-3.8-flash",
    provider: "google",
    displayName: "Gemini 3.8 Flash",
    size: "mid",
    // List price from 2027-01-01. Through 2026-12-31 Google gives 50% credits
    // back (effective $0.75 / $3.75); we model the list price.
    inputPerMTok: 1.5,
    outputPerMTok: 7.5,
    cacheWritePerMTok: null,
    cacheReadPerMTok: 0.15,
    batchDiscount: 0.5, // $0.75 / $3.75 at list
    pricingUrl: "https://cloud.google.com/model-garden/pricing",
    checkedOn: "2026-12-24",
  },
  {
    id: "gemini-3.1-flash-lite",
    provider: "google",
    displayName: "Gemini 3.1 Flash-Lite",
    size: "small",
    // Text/image/video input. Audio input is $0.50.
    inputPerMTok: 0.25,
    outputPerMTok: 1.5,
    cacheWritePerMTok: null,
    cacheReadPerMTok: 0.025,
    batchDiscount: 0.5, // $0.125 / $0.75
    pricingUrl: "https://cloud.google.com/model-garden/pricing",
    checkedOn: "2026-12-24",
  },

  // --- Mistral (global endpoint; regional inference adds 10%) ---
  {
    id: "mistral-large-4",
    provider: "mistral",
    displayName: "Mistral Large 4",
    size: "flagship",
    inputPerMTok: 0.7,
    outputPerMTok: 2.1,
    cacheWritePerMTok: null,
    cacheReadPerMTok: 0.07,
    batchDiscount: 0.5, // docs: batch API is a 50% discount
    pricingUrl: "https://docs.mistral.ai/inference/pricing",
    checkedOn: "2026-12-24",
  },
  {
    id: "mistral-small-4",
    provider: "mistral",
    displayName: "Mistral Small 4",
    size: "mid",
    inputPerMTok: 0.15,
    outputPerMTok: 0.6,
    cacheWritePerMTok: null,
    cacheReadPerMTok: null, // no cached-input price listed
    batchDiscount: 0.5,
    pricingUrl: "https://docs.mistral.ai/inference/pricing",
    checkedOn: "2026-12-24",
  },
  {
    id: "ministral-3-3b",
    provider: "mistral",
    displayName: "Ministral 3 (3B)",
    size: "small",
    inputPerMTok: 0.1,
    outputPerMTok: 0.1,
    cacheWritePerMTok: null,
    cacheReadPerMTok: null, // no cached-input price listed
    batchDiscount: 0.5,
    pricingUrl: "https://docs.mistral.ai/inference/pricing",
    checkedOn: "2026-12-24",
  },

  // --- DeepSeek (peak rates; off-peak is 50% off). Only two models are
  // sold, so there is no separate mid tier. ---
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    displayName: "DeepSeek V4 Pro (0813)",
    size: "flagship",
    inputPerMTok: 1.32,
    outputPerMTok: 3.96,
    cacheWritePerMTok: null,
    cacheReadPerMTok: 0.044,
    batchDiscount: null, // no batch API discount listed
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    checkedOn: "2026-12-24",
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    displayName: "DeepSeek V4.1 Flash (1214)",
    size: "small",
    inputPerMTok: 0.3,
    outputPerMTok: 1.2,
    cacheWritePerMTok: null,
    cacheReadPerMTok: 0.006,
    batchDiscount: null,
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    checkedOn: "2026-12-24",
  },

  // --- Hosted open-weight models (Together AI serverless) ---
  {
    id: "together-kimi-k3-1-pro",
    provider: "open-weight",
    displayName: "Kimi K3.1 Pro (Together AI)",
    size: "flagship",
    inputPerMTok: 2.0,
    outputPerMTok: 10.0,
    cacheWritePerMTok: null,
    cacheReadPerMTok: 0.2,
    batchDiscount: null, // Together batch discount is per-model and not stated as a %
    pricingUrl: "https://www.together.ai/pricing",
    checkedOn: "2026-12-24",
  },
  {
    id: "together-nemotron-3-5-super-vl",
    provider: "open-weight",
    displayName: "NVIDIA Nemotron 3.5 Super VL (Together AI)",
    size: "mid",
    inputPerMTok: 0.15,
    outputPerMTok: 0.5,
    cacheWritePerMTok: null,
    cacheReadPerMTok: 0.02,
    batchDiscount: null,
    pricingUrl: "https://www.together.ai/pricing",
    checkedOn: "2026-12-24",
  },
  {
    id: "together-qwen3-5-9b",
    provider: "open-weight",
    displayName: "Qwen3.5 9B (Together AI)",
    size: "small",
    inputPerMTok: 0.17,
    outputPerMTok: 0.25,
    cacheWritePerMTok: null,
    cacheReadPerMTok: null, // no cached-input price listed
    batchDiscount: null,
    pricingUrl: "https://www.together.ai/pricing",
    checkedOn: "2026-12-24",
  },
];

export function getModel(id: string): ModelPricing | undefined {
  return MODELS.find((m) => m.id === id);
}