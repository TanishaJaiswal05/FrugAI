import { describe, expect, it } from "vitest";
import {
  optimizeLineThroughBatch,
  rankModelsForLine,
} from "@/lib/engine/optimize";
import { MODELS } from "@/lib/pricing/models";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type WorkloadLine,
} from "@/lib/types";

const BASE: WorkloadLine = {
  id: "line-1",
  label: "Selection",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 50_000,
  avgInputTokens: 800,
  avgOutputTokens: 20,
  taskType: "chat",
  quality: "cheapest",
  repeatedPrefixShare: 0.9,
  batchableShare: 0,
};

function finalCost(line: WorkloadLine): number {
  const { steps } = optimizeLineThroughBatch(line);
  return steps[steps.length - 1].costAfter;
}

describe("model selection uses the cost after caching and batch", () => {
  it("prefers a model with cached-input pricing over a slightly cheaper list price without it", () => {
    // Ministral 3 has the lower list cost here but no cached-input price.
    const draft = optimizeLineThroughBatch(BASE);
    expect(draft.selectedModels).toEqual([
      { modelId: "claude-haiku-5-5", share: 1 },
    ]);
  });

  it("never recommends a plan that costs more than optimising the current model", () => {
    for (const model of MODELS) {
      for (const taskType of TASK_TYPES) {
        for (const quality of QUALITY_REQUIREMENTS) {
          for (const repeatedPrefixShare of [0, 0.5, 0.9]) {
            for (const batchableShare of [0, 1]) {
              const line: WorkloadLine = {
                ...BASE,
                modelId: model.id,
                taskType,
                quality,
                repeatedPrefixShare,
                batchableShare,
              };
              const current = rankModelsForLine(line).find(
                (option) => option.isCurrent,
              );
              expect(finalCost(line)).toBeLessThanOrEqual(
                current!.optimizedUsd + 0.011,
              );
            }
          }
        }
      }
    }
  });

  it("keeps every marginal lever saving non-negative", () => {
    for (const model of MODELS) {
      for (const quality of QUALITY_REQUIREMENTS) {
        const { steps } = optimizeLineThroughBatch({
          ...BASE,
          modelId: model.id,
          quality,
          batchableShare: 0.5,
        });
        for (const step of steps) expect(step.savings).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
