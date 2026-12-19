import type { QualityTier, TaskType } from "../types";

export interface TierPlacement {
  tier: QualityTier;
  /** Benchmark, leaderboard or provider-docs URL backing this placement. */
  sourceUrl: string;
  /** True where the placement is your judgment rather than a direct benchmark. */
  judgment?: boolean;
}

/**
 * modelId -> taskType -> placement. Mirror every entry in MODEL_TIERS.md.
 * TODO (Day 2): fill after prices are in. "Model X is better" is not a source.
 */
export const MODEL_TIERS: Record<
  string,
  Partial<Record<TaskType, TierPlacement>>
> = {};
