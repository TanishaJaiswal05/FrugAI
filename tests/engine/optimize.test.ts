import { describe, expect, it } from "vitest";
import {
  LEVER_ORDER,
  optimizeWorkload,
  rankModelsForLine,
  type LineOptimization,
  type TierLookup,
  type WorkloadOptimization,
} from "@/lib/engine";
import { MODELS } from "@/lib/pricing/models";
import { MODEL_TIERS } from "@/lib/pricing/tiers";
import {
  TASK_TYPES,
  type ModelPricing,
  type QualityTier,
  type WorkloadLine,
} from "@/lib/types";

// Fixtures below exist to isolate arithmetic and lever ordering. They are NOT
// real provider prices; real prices live in src/lib/pricing/models.ts.

function model(
  p: Partial<ModelPricing> &
    Pick<ModelPricing, "id" | "inputPerMTok">,
): ModelPricing {
  return {
    provider: "openai",
    displayName: p.id,
    size: "mid",
    outputPerMTok: 0,
    cacheWritePerMTok: null,
    cacheReadPerMTok: null,
    batchDiscount: null,
    pricingUrl: "https://example.test/pricing",
    checkedOn: "2026-12-19",
    ...p,
  };
}

function line(
  p: Partial<WorkloadLine> & Pick<WorkloadLine, "modelId">,
): WorkloadLine {
  return {
    id: "line-1",
    label: "Test line",
    requestsPerMonth: 1,
    avgInputTokens: 1_000_000,
    avgOutputTokens: 0,
    taskType: "chat",
    quality: "cheapest",
    repeatedPrefixShare: 0,
    batchableShare: 0,
    ...p,
  };
}

function tiersFor(entries: Record<string, QualityTier>): TierLookup {
  const table: TierLookup = {};
  for (const [id, tier] of Object.entries(entries)) {
    table[id] = {
      chat: { tier },
      classification_extraction: { tier },
      summarisation: { tier },
      code_generation: { tier },
      rag_qa: { tier },
      agentic: { tier },
    };
  }
  return table;
}

type LeverName = (typeof LEVER_ORDER)[number];

function lineStep(optimized: LineOptimization, lever: LeverName) {
  const found = optimized.steps.find((s) => s.lever === lever);
  if (!found) throw new Error(`missing step ${lever}`);
  return { ...found, savingsUsd: found.savings };
}

function leverTotal(optimized: WorkloadOptimization, lever: LeverName) {
  const found = optimized.levers.find((l) => l.lever === lever);
  if (!found) throw new Error(`missing lever ${lever}`);
  return found.savingsUsd;
}

const NO_COMMITTED = {
  committedDiscount: 0,
  meterlineCtaThresholdUsd: 1_000_000_000,
} as const;

describe("downgrade and routing", () => {
  it("downgrade respects the quality tier", () => {
    const models = [
      model({ id: "expensive", inputPerMTok: 10 }),
      model({ id: "strong", inputPerMTok: 1 }),
      model({ id: "mid", inputPerMTok: 0.5 }),
    ];
    const tiers = tiersFor({ expensive: 1, strong: 1, mid: 2 });
    const base = line({ modelId: "expensive", requestsPerMonth: 1 });
    const options = { models, tiers, routingRoutedShare: 0, ...NO_COMMITTED };

    const frontier = optimizeWorkload(
      { lines: [{ ...base, quality: "frontier" }] },
      options,
    );
    expect(frontier.lines[0].selectedModels).toEqual([
      { modelId: "strong", share: 1 },
    ]);
    expect(frontier.optimizedMonthlyUsd).toBeCloseTo(1, 10);

    const goodEnough = optimizeWorkload(
      { lines: [{ ...base, quality: "good_enough" }] },
      options,
    );
    expect(goodEnough.lines[0].selectedModels).toEqual([
      { modelId: "mid", share: 1 },
    ]);
    expect(goodEnough.optimizedMonthlyUsd).toBeCloseTo(0.5, 10);
  });

  it("routes 70/30 to the cheapest model within one tier when no full downgrade helps", () => {
    const models = [
      model({ id: "frontier", inputPerMTok: 10 }),
      model({ id: "mid", inputPerMTok: 2 }),
    ];
    const tiers = tiersFor({ frontier: 1, mid: 2 });

    const result = optimizeWorkload(
      {
        lines: [
          line({
            modelId: "frontier",
            quality: "frontier",
            requestsPerMonth: 1,
          }),
        ],
      },
      { models, tiers, ...NO_COMMITTED },
    );

    const selected = result.lines[0].selectedModels;
    expect(selected).toHaveLength(2);
    expect(selected[0].modelId).toBe("frontier");
    expect(selected[0].share).toBeCloseTo(0.3, 10);
    expect(selected[1].modelId).toBe("mid");
    expect(selected[1].share).toBeCloseTo(0.7, 10);

    // 30% x $10 + 70% x $2 = $4.40; savings $5.60
    expect(lineStep(result.lines[0], "downgrade").savingsUsd).toBeCloseTo(
      0,
      10,
    );
    expect(lineStep(result.lines[0], "routing").savingsUsd).toBeCloseTo(
      5.6,
      10,
    );
    expect(result.optimizedMonthlyUsd).toBeCloseTo(4.4, 10);
  });

  it("takes a full downgrade when it is cheaper than partial routing", () => {
    const models = [
      model({ id: "frontier", inputPerMTok: 10 }),
      model({ id: "same-tier-cheap", inputPerMTok: 1 }),
      model({ id: "mid", inputPerMTok: 2 }),
    ];
    const tiers = tiersFor({ frontier: 1, "same-tier-cheap": 1, mid: 2 });

    const result = optimizeWorkload(
      {
        lines: [
          line({
            modelId: "frontier",
            quality: "frontier",
            requestsPerMonth: 1,
          }),
        ],
      },
      { models, tiers, ...NO_COMMITTED },
    );

    // Full downgrade costs $1; routing 70% to the same-tier-cheap model costs
    // 0.3 x $10 + 0.7 x $1 = $3.70, so downgrade wins and routing saves $0.
    expect(result.lines[0].selectedModels).toEqual([
      { modelId: "same-tier-cheap", share: 1 },
    ]);
    expect(lineStep(result.lines[0], "downgrade").savingsUsd).toBeCloseTo(
      9,
      10,
    );
    expect(lineStep(result.lines[0], "routing").savingsUsd).toBeCloseTo(0, 10);
    expect(result.optimizedMonthlyUsd).toBeCloseTo(1, 10);
  });
});

describe("caching and batch", () => {
  it("uses the provider's cache read and write prices", () => {
    const withWriteFee = model({
      id: "cache-write",
      inputPerMTok: 10,
      cacheReadPerMTok: 1,
      cacheWritePerMTok: 2.5,
    });
    const result = optimizeWorkload(
      {
        lines: [
          line({
            modelId: "cache-write",
            quality: "frontier",
            repeatedPrefixShare: 1,
            requestsPerMonth: 1_000,
            avgInputTokens: 1_000,
          }),
        ],
      },
      {
        models: [withWriteFee],
        tiers: tiersFor({ "cache-write": 1 }),
        ...NO_COMMITTED,
      },
    );

    // 10% of cacheable tokens are writes at $2.50, 90% reads at $1.00:
    // 0.1 x 2.5 + 0.9 x 1 = $1.15 per 1M tokens.
    const caching = lineStep(result.lines[0], "caching");
    expect(caching.costAfter).toBeCloseTo(1.15, 10);
    expect(caching.savingsUsd).toBeCloseTo(8.85, 10);
    expect(result.optimizedMonthlyUsd).toBeCloseTo(1.15, 10);

    // No separate write fee: every cached token is billed at the read price.
    const noWriteFee = model({
      id: "no-write",
      inputPerMTok: 10,
      cacheReadPerMTok: 1,
      cacheWritePerMTok: null,
    });
    const noWriteResult = optimizeWorkload(
      {
        lines: [
          line({
            modelId: "no-write",
            quality: "frontier",
            repeatedPrefixShare: 1,
            requestsPerMonth: 1_000,
            avgInputTokens: 1_000,
          }),
        ],
      },
      {
        models: [noWriteFee],
        tiers: tiersFor({ "no-write": 1 }),
        ...NO_COMMITTED,
      },
    );
    expect(
      lineStep(noWriteResult.lines[0], "caching").costAfter,
    ).toBeCloseTo(1, 10);

    // No published cached-input price: caching is unavailable, savings are $0.
    const noCache = model({
      id: "no-cache",
      inputPerMTok: 10,
      cacheReadPerMTok: null,
    });
    const noCacheResult = optimizeWorkload(
      {
        lines: [
          line({
            modelId: "no-cache",
            quality: "frontier",
            repeatedPrefixShare: 1,
            requestsPerMonth: 1_000,
            avgInputTokens: 1_000,
          }),
        ],
      },
      {
        models: [noCache],
        tiers: tiersFor({ "no-cache": 1 }),
        ...NO_COMMITTED,
      },
    );
    expect(lineStep(noCacheResult.lines[0], "caching").savingsUsd).toBeCloseTo(
      0,
      10,
    );
    expect(noCacheResult.optimizedMonthlyUsd).toBeCloseTo(10, 10);
  });

  it("does not recommend caching at very low volume when the write fee beats the saving", () => {
    const writeCostsMore = model({
      id: "write-costs-more",
      inputPerMTok: 10,
      cacheReadPerMTok: 1,
      cacheWritePerMTok: 12.5,
    });
    const result = optimizeWorkload(
      {
        lines: [
          line({
            modelId: "write-costs-more",
            quality: "frontier",
            repeatedPrefixShare: 1,
            requestsPerMonth: 1,
          }),
        ],
      },
      {
        models: [writeCostsMore],
        tiers: tiersFor({ "write-costs-more": 1 }),
        ...NO_COMMITTED,
      },
    );

    // One request can only produce a cache write (12.5 > 10 list input), so
    // caching is negative and must be skipped rather than recommended.
    const caching = lineStep(result.lines[0], "caching");
    expect(caching.costAfter).toBeCloseTo(10, 10);
    expect(caching.savingsUsd).toBeCloseTo(0, 10);
    expect(caching.note).toMatch(/not recommended/i);
    expect(result.optimizedMonthlyUsd).toBeCloseTo(10, 10);
  });

  it("computes batch savings from uncached cost when caching is skipped", () => {
    const writeCostly = model({
      id: "write-costly",
      inputPerMTok: 10,
      cacheReadPerMTok: 1,
      cacheWritePerMTok: 12.5,
      batchDiscount: 0.5,
    });
    const result = optimizeWorkload(
      {
        lines: [
          line({
            modelId: "write-costly",
            requestsPerMonth: 1,
            repeatedPrefixShare: 1,
            batchableShare: 1,
          }),
        ],
      },
      {
        models: [writeCostly],
        tiers: tiersFor({ "write-costly": 1 }),
        ...NO_COMMITTED,
      },
    );

    // One request can only write to cache at $12.50, more than $10 list input,
    // so caching is skipped. Batch must then discount the uncached $10 to $5,
    // not the $12.50 cache-write cost.
    const caching = lineStep(result.lines[0], "caching");
    expect(caching.costAfter).toBeCloseTo(10, 10);
    expect(caching.savingsUsd).toBeCloseTo(0, 10);

    const batch = lineStep(result.lines[0], "batch");
    expect(batch.costAfter).toBeCloseTo(5, 10);
    expect(batch.savingsUsd).toBeCloseTo(5, 10);
    expect(result.optimizedMonthlyUsd).toBeCloseTo(5, 10);
  });

  it("skips sub-cent caching on a tiny workload and reports already efficient", () => {
    const tinyCache = model({
      id: "tiny-cache",
      inputPerMTok: 1,
      cacheReadPerMTok: 0.1,
    });
    const result = optimizeWorkload(
      {
        lines: [
          line({
            modelId: "tiny-cache",
            quality: "frontier",
            repeatedPrefixShare: 1,
            requestsPerMonth: 1,
            avgInputTokens: 1_000,
            avgOutputTokens: 0,
          }),
        ],
      },
      {
        models: [tinyCache],
        tiers: tiersFor({ "tiny-cache": 1 }),
        ...NO_COMMITTED,
      },
    );

    // Baseline $0.001; a cache hit saves $0.0009, below the $0.01 floor.
    expect(result.baselineMonthlyUsd).toBeCloseTo(0.001, 10);
    expect(lineStep(result.lines[0], "caching").savingsUsd).toBeCloseTo(
      0,
      10,
    );
    expect(result.totalSavingsUsd).toBeCloseTo(0, 10);
    expect(result.notes.join(" ")).toMatch(/already efficient/i);
  });

  it("applies the batch discount to the batchable share only, on post-cache cost", () => {
    const batchModel = model({
      id: "batch",
      inputPerMTok: 10,
      cacheReadPerMTok: 1,
      cacheWritePerMTok: null,
      batchDiscount: 0.5,
    });

    const result = optimizeWorkload(
      {
        lines: [
          line({
            modelId: "batch",
            quality: "frontier",
            repeatedPrefixShare: 1,
            batchableShare: 0.4,
            requestsPerMonth: 1,
          }),
        ],
      },
      {
        models: [batchModel],
        tiers: tiersFor({ batch: 1 }),
        ...NO_COMMITTED,
      },
    );

    // Caching brings $10 -> $1. Batch discounts only the 40% batchable share:
    // 0.6 x $1 + 0.4 x $1 x 50% = $0.80 (savings $0.20).
    expect(lineStep(result.lines[0], "caching").costAfter).toBeCloseTo(1, 10);
    const batch = lineStep(result.lines[0], "batch");
    expect(batch.costAfter).toBeCloseTo(0.8, 10);
    expect(batch.savingsUsd).toBeCloseTo(0.2, 10);
    expect(result.optimizedMonthlyUsd).toBeCloseTo(0.8, 10);
  });
});

describe("no double-counting", () => {
  it("never applies caching savings from a model that was replaced by a downgrade", () => {
    const current = model({
      id: "current",
      inputPerMTok: 10,
      cacheReadPerMTok: 1,
      cacheWritePerMTok: 2,
    });
    const target = model({
      id: "target",
      inputPerMTok: 2,
      cacheReadPerMTok: null,
    });

    const result = optimizeWorkload(
      {
        lines: [
          line({
            modelId: "current",
            quality: "cheapest",
            repeatedPrefixShare: 0.5,
            batchableShare: 1,
            requestsPerMonth: 1,
          }),
        ],
      },
      {
        models: [current, target],
        tiers: tiersFor({ current: 3, target: 3 }),
        ...NO_COMMITTED,
      },
    );

    const optimizedLine = result.lines[0];
    expect(optimizedLine.selectedModels).toEqual([
      { modelId: "target", share: 1 },
    ]);

    // The original model has cache pricing; the target does not. If caching
    // were measured on the original model this step would invent savings.
    expect(lineStep(optimizedLine, "downgrade").savingsUsd).toBeCloseTo(
      8,
      10,
    );
    expect(lineStep(optimizedLine, "caching").savingsUsd).toBeCloseTo(0, 10);
    expect(lineStep(optimizedLine, "batch").savingsUsd).toBeCloseTo(0, 10);

    const stepSum = optimizedLine.steps.reduce(
      (total, step) => total + step.savings,
      0,
    );
    expect(stepSum).toBeCloseTo(optimizedLine.savingsUsd, 10);
    expect(stepSum).toBeCloseTo(8, 10);
    expect(result.totalSavingsUsd).toBeCloseTo(8, 10);
  });

  it("compounds caching and batch on the remaining cost and all levers sum to the total", () => {
    const compound = model({
      id: "compound",
      inputPerMTok: 10,
      cacheReadPerMTok: 1,
      cacheWritePerMTok: null,
      batchDiscount: 0.5,
    });

    const result = optimizeWorkload(
      {
        lines: [
          line({
            modelId: "compound",
            quality: "frontier",
            repeatedPrefixShare: 1,
            batchableShare: 1,
            requestsPerMonth: 1,
          }),
        ],
      },
      {
        models: [compound],
        tiers: tiersFor({ compound: 1 }),
        ...NO_COMMITTED,
      },
    );

    // $10 -> caching $1 (saves $9) -> batch 50% off $1 = $0.50 (saves $0.50).
    // Total savings $9.50; a double-counted batch on list price would show $14.
    expect(lineStep(result.lines[0], "caching").savingsUsd).toBeCloseTo(
      9,
      10,
    );
    expect(lineStep(result.lines[0], "batch").savingsUsd).toBeCloseTo(0.5, 10);
    expect(result.totalSavingsUsd).toBeCloseTo(9.5, 10);
    expect(result.optimizedMonthlyUsd).toBeCloseTo(0.5, 10);

    expect(result.levers.map((l) => l.lever)).toEqual([...LEVER_ORDER]);
    const leverSum = result.levers.reduce(
      (total, lever) => total + lever.savingsUsd,
      0,
    );
    expect(leverSum).toBeCloseTo(result.totalSavingsUsd, 10);
  });

  it("sums all five levers' marginal savings to the total savings", () => {
    const pricier = model({ id: "pricier", inputPerMTok: 100 });
    const cheaper = model({
      id: "cheaper",
      inputPerMTok: 20,
      cacheReadPerMTok: 2,
      batchDiscount: 0.5,
    });
    const routeCurrent = model({ id: "route-current", inputPerMTok: 100 });
    const routeTarget = model({ id: "route-target", inputPerMTok: 50 });

    const result = optimizeWorkload(
      {
        lines: [
          line({
            id: "downgrade-line",
            modelId: "pricier",
            quality: "cheapest",
            requestsPerMonth: 1,
            repeatedPrefixShare: 1,
            batchableShare: 1,
          }),
          line({
            id: "routing-line",
            modelId: "route-current",
            quality: "good_enough",
            requestsPerMonth: 1,
          }),
        ],
      },
      {
        models: [pricier, cheaper, routeCurrent, routeTarget],
        tiers: tiersFor({
          pricier: 2,
          cheaper: 3,
          "route-current": 2,
          "route-target": 3,
        }),
      },
    );

    expect(result.levers.map((lever) => lever.lever)).toEqual([...LEVER_ORDER]);
    for (const lever of result.levers) {
      expect(lever.savingsUsd).toBeGreaterThan(0);
    }
    const leverSum = result.levers.reduce(
      (total, lever) => total + lever.savingsUsd,
      0,
    );
    expect(leverSum).toBeCloseTo(result.totalSavingsUsd, 10);
    expect(result.totalSavingsUsd).toBeCloseTo(
      result.baselineMonthlyUsd - result.optimizedMonthlyUsd,
      10,
    );

    for (const optimizedLine of result.lines) {
      const stepSum = optimizedLine.steps.reduce(
        (total, step) => total + step.savings,
        0,
      );
      expect(stepSum).toBeCloseTo(optimizedLine.savingsUsd, 10);
      expect(optimizedLine.savingsUsd).toBeCloseTo(
        optimizedLine.baselineUsd - optimizedLine.optimizedUsd,
        10,
      );
    }
  });

  it("keeps every line and lever additive on a real multi-line workload", () => {
    const workload = {
      lines: [
        line({
          id: "support",
          label: "Support chat",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 600_000,
          avgInputTokens: 1_500,
          avgOutputTokens: 400,
          taskType: "chat",
          quality: "good_enough",
          repeatedPrefixShare: 0.6,
          batchableShare: 0.2,
        }),
        line({
          id: "rag",
          label: "RAG answers",
          modelId: "claude-opus-5-5",
          requestsPerMonth: 150_000,
          avgInputTokens: 6_000,
          avgOutputTokens: 600,
          taskType: "rag_qa",
          quality: "frontier",
          repeatedPrefixShare: 0.5,
          batchableShare: 0,
        }),
      ],
    };

    const result = optimizeWorkload(workload);

    expect(result.baselineMonthlyUsd).toBeGreaterThan(0);
    expect(result.totalSavingsUsd).toBeCloseTo(
      result.baselineMonthlyUsd - result.optimizedMonthlyUsd,
      8,
    );
    expect(
      result.levers.reduce((total, lever) => total + lever.savingsUsd, 0),
    ).toBeCloseTo(result.totalSavingsUsd, 8);

    for (const optimizedLine of result.lines) {
      expect(optimizedLine.steps.map((s) => s.lever)).toEqual([...LEVER_ORDER]);
      expect(
        optimizedLine.steps.reduce((total, step) => total + step.savings, 0),
      ).toBeCloseTo(optimizedLine.savingsUsd, 8);
      expect(optimizedLine.savingsUsd).toBeCloseTo(
        optimizedLine.baselineUsd - optimizedLine.optimizedUsd,
        8,
      );
      for (let i = 1; i < optimizedLine.steps.length; i++) {
        expect(optimizedLine.steps[i].costBefore).toBeCloseTo(
          optimizedLine.steps[i - 1].costAfter,
          10,
        );
      }
    }

    expect(result.showMeterlineCta).toBe(result.totalSavingsUsd >= 1_000);
    expect(leverTotal(result, "downgrade")).toBeGreaterThanOrEqual(0);
    expect(leverTotal(result, "routing")).toBeGreaterThanOrEqual(0);
  });
});

describe("committed capacity, honest zeroes and CTA", () => {
  it("reports no meaningful savings for an already-efficient setup", () => {
    const lean = model({ id: "lean", inputPerMTok: 1, outputPerMTok: 1 });
    const result = optimizeWorkload(
      {
        lines: [
          line({
            modelId: "lean",
            quality: "cheapest",
            requestsPerMonth: 100,
            avgInputTokens: 1_000,
            avgOutputTokens: 100,
          }),
        ],
      },
      { models: [lean], tiers: tiersFor({ lean: 1 }) },
    );

    // $0.10 input + $0.01 output = $0.11. Committed capacity takes 20%,
    // leaving $0.088, but total savings stay under $1 so the workload is still
    // classified as already efficient.
    expect(result.baselineMonthlyUsd).toBeCloseTo(0.11, 10);
    expect(result.totalSavingsUsd).toBeCloseTo(0.022, 10);
    expect(result.optimizedMonthlyUsd).toBeCloseTo(0.088, 10);
    expect(result.showMeterlineCta).toBe(false);
    expect(result.notes.join(" ")).toMatch(/already efficient/i);
    expect(lineStep(result.lines[0], "committed").savingsUsd).toBeCloseTo(
      0.022,
      10,
    );
  });

  it("applies 20% committed capacity to any positive remaining bill", () => {
    const pricey = model({ id: "pricey", inputPerMTok: 200, outputPerMTok: 0 });
    const options = { models: [pricey], tiers: tiersFor({ pricey: 1 }) };

    const above = optimizeWorkload(
      {
        lines: [
          line({ modelId: "pricey", requestsPerMonth: 1, quality: "cheapest" }),
        ],
      },
      options,
    );
    expect(above.baselineMonthlyUsd).toBeCloseTo(200, 10);
    expect(lineStep(above.lines[0], "committed").savingsUsd).toBeCloseTo(
      40,
      10,
    );
    expect(above.optimizedMonthlyUsd).toBeCloseTo(160, 10);
    expect(above.totalSavingsUsd).toBeCloseTo(40, 10);

    // A $50 bill is below the old $100 threshold but still gets the 20%.
    const cheap = model({ id: "cheap", inputPerMTok: 50, outputPerMTok: 0 });
    const belowOldMinimum = optimizeWorkload(
      {
        lines: [
          line({ modelId: "cheap", requestsPerMonth: 1, quality: "cheapest" }),
        ],
      },
      { models: [cheap], tiers: tiersFor({ cheap: 1 }) },
    );
    expect(belowOldMinimum.baselineMonthlyUsd).toBeCloseTo(50, 10);
    expect(lineStep(belowOldMinimum.lines[0], "committed").savingsUsd).toBeCloseTo(
      10,
      10,
    );
    expect(belowOldMinimum.optimizedMonthlyUsd).toBeCloseTo(40, 10);
    expect(belowOldMinimum.totalSavingsUsd).toBeCloseTo(10, 10);

    // A zero bill has nothing left to discount.
    const zero = optimizeWorkload(
      {
        lines: [
          line({
            modelId: "cheap",
            requestsPerMonth: 0,
            quality: "cheapest",
          }),
        ],
      },
      { models: [cheap], tiers: tiersFor({ cheap: 1 }) },
    );
    expect(zero.baselineMonthlyUsd).toBeCloseTo(0, 10);
    expect(lineStep(zero.lines[0], "committed").savingsUsd).toBeCloseTo(0, 10);
    expect(zero.totalSavingsUsd).toBeCloseTo(0, 10);
  });

  it("shows the Meterline CTA once monthly savings reach $1,000", () => {
    const current = model({ id: "current", inputPerMTok: 3_000 });
    const target = model({ id: "target", inputPerMTok: 2_000 });
    const options = {
      models: [current, target],
      tiers: tiersFor({ current: 1, target: 1 }),
      committedDiscount: 0,
      meterlineCtaThresholdUsd: 1_000,
    };
    const base = line({
      modelId: "current",
      quality: "frontier",
      requestsPerMonth: 1,
    });

    const atThreshold = optimizeWorkload(
      { lines: [base] },
      { ...options, models: [current, model({ id: "target", inputPerMTok: 2_000 })] },
    );
    expect(atThreshold.totalSavingsUsd).toBeCloseTo(1_000, 10);
    expect(atThreshold.showMeterlineCta).toBe(true);
    expect(atThreshold.notes.join(" ")).toMatch(/Meterline committed capacity/i);

    const justBelow = optimizeWorkload(
      { lines: [base] },
      {
        ...options,
        models: [current, model({ id: "target", inputPerMTok: 2_000.5 })],
      },
    );
    expect(justBelow.totalSavingsUsd).toBeLessThan(1_000);
    expect(justBelow.showMeterlineCta).toBe(false);
  });
});

describe("model comparison and data integrity", () => {
  it("ranks the top eligible models plus the current model", () => {
    const models = [
      model({ id: "current", inputPerMTok: 10 }),
      model({ id: "cheap-1", inputPerMTok: 2 }),
      model({ id: "cheap-2", inputPerMTok: 3 }),
      model({ id: "cheap-3", inputPerMTok: 4 }),
      model({ id: "ineligible", inputPerMTok: 1 }),
      model({ id: "flagship", inputPerMTok: 20 }),
    ];
    const tiers = tiersFor({
      current: 3,
      "cheap-1": 2,
      "cheap-2": 2,
      "cheap-3": 2,
      ineligible: 3,
      flagship: 1,
    });

    const ranked = rankModelsForLine(
      line({
        modelId: "current",
        quality: "good_enough",
        requestsPerMonth: 1,
      }),
      { models, tiers, limit: 3 },
    );

    expect(ranked.map((option) => option.modelId)).toEqual([
      "cheap-1",
      "cheap-2",
      "current",
    ]);
    expect(ranked[0].meetsQuality).toBe(true);
    expect(ranked[2].isCurrent).toBe(true);
    expect(ranked.some((option) => option.modelId === "ineligible")).toBe(
      false,
    );
    expect(ranked.some((option) => option.modelId === "flagship")).toBe(false);
  });

  it("applies the engine's caching and batch skip rules to ranked option costs", () => {
    const writeCostly = model({
      id: "write-costly",
      inputPerMTok: 10,
      cacheReadPerMTok: 1,
      cacheWritePerMTok: 12.5,
      batchDiscount: 0.5,
    });
    const noBatch = model({
      id: "no-batch",
      inputPerMTok: 9,
      cacheReadPerMTok: 1,
      cacheWritePerMTok: 12.5,
    });

    const ranked = rankModelsForLine(
      line({
        modelId: "write-costly",
        requestsPerMonth: 1,
        repeatedPrefixShare: 1,
        batchableShare: 1,
        quality: "cheapest",
      }),
      {
        models: [writeCostly, noBatch],
        tiers: tiersFor({ "write-costly": 1, "no-batch": 1 }),
        limit: 3,
      },
    );

    // Caching would cost $12.50 vs $10 list, so it is skipped. Batch then
    // discounts the uncached $10 to $5 rather than compounding a cache write.
    const currentOption = ranked.find((option) => option.isCurrent);
    expect(currentOption?.optimizedUsd).toBeCloseTo(5, 10);

    // The other model has no batch discount, so after the skipped cache it
    // stays at its $9 list cost.
    const otherOption = ranked.find((option) => option.modelId === "no-batch");
    expect(otherOption?.optimizedUsd).toBeCloseTo(9, 10);
  });

  it("has a sourced tier for every model and task type", () => {
    for (const modelPricing of MODELS) {
      for (const task of TASK_TYPES) {
        const placement = MODEL_TIERS[modelPricing.id]?.[task];
        expect(placement, `${modelPricing.id} / ${task}`).toBeDefined();
        expect(placement!.tier).toBeGreaterThanOrEqual(1);
        expect(placement!.tier).toBeLessThanOrEqual(4);
        expect(placement!.sourceUrl).toMatch(/^https:\/\//);
      }
    }
  });

  it("throws on an unknown model id rather than guessing", () => {
    expect(() =>
      optimizeWorkload({ lines: [line({ modelId: "not-a-model" })] }),
    ).toThrow(/Unknown model/);
  });
});
