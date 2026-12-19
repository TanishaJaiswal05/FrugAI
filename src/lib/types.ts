export const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "open-weight",
] as const;
export type Provider = (typeof PROVIDERS)[number];

export const MODEL_SIZES = ["flagship", "mid", "small"] as const;
export type ModelSize = (typeof MODEL_SIZES)[number];

export const TASK_TYPES = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic",
] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "frontier",
  "good_enough",
  "cheapest",
] as const;
export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

/** Quality tier per task type. 1 = frontier, 2 = strong, 3 = capable, 4 = basic. */
export type QualityTier = 1 | 2 | 3 | 4;

/** One row of PRICING_SOURCES.md. Prices are USD per 1M tokens. */
export interface ModelPricing {
  id: string;
  provider: Provider;
  displayName: string;
  size: ModelSize;
  inputPerMTok: number;
  outputPerMTok: number;
  /** null = provider has no prompt caching for this model. */
  cacheWritePerMTok: number | null;
  cacheReadPerMTok: number | null;
  /** Fraction off list price for batch jobs (0.5 = 50% off). null = no batch API. */
  batchDiscount: number | null;
  pricingUrl: string;
  /** ISO date (YYYY-MM-DD) you verified the price on the official page. */
  checkedOn: string;
}

/** One line of a user's workload (validated by WorkloadLineSchema). */
export interface WorkloadLine {
  id: string;
  label: string;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  quality: QualityRequirement;
  /** 0..1 share of input tokens that is a repeated prefix (cacheable). */
  repeatedPrefixShare: number;
  /** 0..1 share of requests that can wait up to 24h (batchable). */
  batchableShare: number;
}
