import type { QualityTier, TaskType } from "../types";

export interface TierPlacement {
  tier: QualityTier;
  /** Benchmark, leaderboard or provider-docs URL backing this placement. */
  sourceUrl: string;
  /** True where the placement is my judgment rather than a direct benchmark. */
  judgment?: boolean;
}

/**
 * modelId -> taskType -> placement. Mirrors MODEL_TIERS.md.
 *
 * Public leaderboard source: Artificial Analysis, checked 2026-12-19
 * (Claude Opus 5.6 and Sonnet 5.6 added 2026-12-23).
 * The Intelligence Index is a composite, so using it as the default tier for
 * every task is a conservative baseline; task-specific overrides are applied
 * only where the model's own benchmark breakdown shows a clear gap.
 */
export type TierTable = Record<
  string,
  Partial<Record<TaskType, TierPlacement>>
>;

const aaModel = (slug: string) => `https://artificialanalysis.ai/models/${slug}`;

/** Same placement for every task type. */
function uniform(
  tier: QualityTier,
  sourceUrl: string,
  judgment = false,
): Record<TaskType, TierPlacement> {
  const placement: TierPlacement = { tier, sourceUrl, judgment };
  return {
    chat: placement,
    classification_extraction: placement,
    summarisation: placement,
    code_generation: placement,
    rag_qa: placement,
    agentic: placement,
  };
}

/** Start from a uniform placement and override selected task types. */
function withOverrides(
  base: TierPlacement,
  overrides: Partial<Record<TaskType, TierPlacement>>,
): Record<TaskType, TierPlacement> {
  const result = uniform(base.tier, base.sourceUrl, base.judgment);
  for (const task of Object.keys(overrides) as TaskType[]) {
    const override = overrides[task];
    if (override) result[task] = override;
  }
  return result;
}

export const MODEL_TIERS: TierTable = {
  // --- Frontier: tier 1 across the board ---
  "claude-fable-5-2": uniform(1, aaModel("claude-fable-5-2")),
  "gpt-6.3-astra": uniform(1, aaModel("gpt-6-3-astra")),
  "claude-opus-5-6": uniform(1, aaModel("claude-opus-5-6")),
  // Mid-size and mid-priced, but its index (59) is inside the tier 1 band.
  "claude-sonnet-5-6": uniform(1, aaModel("claude-sonnet-5-6")),
  "claude-opus-5-5": uniform(1, aaModel("claude-opus-5-5")),
  // Google's flagship; AA has no composite index yet, but its benchmark
  // breakdown (Terminal-Bench 4.1 58.1%, AA-LCR 79.7%) supports tier 1.
  "gemini-4-argon": uniform(1, aaModel("gemini-4-argon"), true),

  // --- Strong: tier 2 ---
  "gpt-6.2-sol": uniform(2, aaModel("gpt-6-2-sol")),
  "claude-sonnet-5-5": uniform(2, aaModel("claude-sonnet-5-5")),
  "together-kimi-k3-1-pro": uniform(2, aaModel("kimi-k3-1-pro")),
  // Flash-class, but GPQA 95.3%, SciCode 56.6%, AA-LCR 81.3%. Terminal-Bench
  // 4.1 is only 18.2%, so agentic drops to tier 3.
  "gemini-3.8-flash": withOverrides(
    { tier: 2, sourceUrl: aaModel("gemini-3-8-flash"), judgment: true },
    {
      agentic: {
        tier: 3,
        sourceUrl: aaModel("gemini-3-8-flash"),
        judgment: true,
      },
    },
  ),
  // Older flagship class: AA-LCR 82.0% supports tier 1 for RAG/long context,
  // Terminal-Bench 4.1 is 4.0% so agentic drops to tier 3.
  "gemini-3.1-pro-preview": withOverrides(
    { tier: 2, sourceUrl: aaModel("gemini-3-1-pro-preview"), judgment: true },
    {
      rag_qa: {
        tier: 1,
        sourceUrl: aaModel("gemini-3-1-pro-preview"),
        judgment: true,
      },
      agentic: {
        tier: 3,
        sourceUrl: aaModel("gemini-3-1-pro-preview"),
        judgment: true,
      },
    },
  ),
  // Open-weights flagship: GPQA 92.8%, AA-LCR 80.3%, FrontierCode 38.8%.
  // Terminal-Bench 4.1 is 14.1%, so agentic drops to tier 3.
  "deepseek-v4-pro": withOverrides(
    { tier: 2, sourceUrl: aaModel("deepseek-v4-pro"), judgment: true },
    {
      agentic: {
        tier: 3,
        sourceUrl: aaModel("deepseek-v4-pro"),
        judgment: true,
      },
    },
  ),

  // --- Capable: tier 3 ---
  "deepseek-flash": uniform(3, aaModel("deepseek-v4-1-flash")),
  "claude-haiku-5-5": uniform(3, aaModel("claude-haiku-5-5")),
  // Flagship size but AA index only 24; keep tier 3 for language tasks and
  // drop to tier 4 for code/agentic where the benchmarks are weakest.
  "mistral-large-4": withOverrides(
    { tier: 3, sourceUrl: aaModel("mistral-large-4"), judgment: true },
    {
      code_generation: {
        tier: 4,
        sourceUrl: aaModel("mistral-large-4"),
        judgment: true,
      },
      agentic: {
        tier: 4,
        sourceUrl: aaModel("mistral-large-4"),
        judgment: true,
      },
    },
  ),
  // GPQA 76.9%, IFBench 48.2%, AA-LCR 49.7%; Terminal-Bench 4.1 is 0%.
  "mistral-small-4": withOverrides(
    { tier: 3, sourceUrl: aaModel("mistral-small-4"), judgment: true },
    {
      code_generation: {
        tier: 4,
        sourceUrl: aaModel("mistral-small-4"),
        judgment: true,
      },
      rag_qa: {
        tier: 4,
        sourceUrl: aaModel("mistral-small-4"),
        judgment: true,
      },
      agentic: {
        tier: 4,
        sourceUrl: aaModel("mistral-small-4"),
        judgment: true,
      },
    },
  ),
  // 9B open model: GPQA 80.6%, AA-LCR 70.0%, Terminal-Bench 4.1 0.5%.
  "together-qwen3-5-9b": withOverrides(
    { tier: 3, sourceUrl: aaModel("qwen3-5-9b"), judgment: true },
    {
      code_generation: {
        tier: 4,
        sourceUrl: aaModel("qwen3-5-9b"),
        judgment: true,
      },
      agentic: {
        tier: 4,
        sourceUrl: aaModel("qwen3-5-9b"),
        judgment: true,
      },
    },
  ),

  // --- Basic: tier 4 ---
  "gpt-6-luna": uniform(4, aaModel("gpt-6-luna")),
  "gemini-3.1-flash-lite": uniform(
    4,
    aaModel("gemini-3-1-flash-lite"),
    true,
  ),
  "ministral-3-3b": uniform(4, aaModel("ministral-3-3b"), true),
  "together-nemotron-3-5-super-vl": uniform(
    4,
    aaModel("nemotron-3-5-super-vl"),
  ),
};
