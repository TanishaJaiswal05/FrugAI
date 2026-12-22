import { describe, expect, it } from "vitest";
import type { IntakeResponse } from "@/lib/schemas";
import {
  missingReviewFields,
  providerForReviewLine,
  reviewFieldDomId,
  reviewToDraft,
  toReviewLines,
  type ReviewLine,
} from "@/lib/intake/review";
import { validateDraft } from "@/lib/workload/form";

const intake: IntakeResponse = {
  lines: [
    {
      label: "Support chat",
      modelId: null,
      requestsPerMonth: null,
      avgInputTokens: null,
      avgOutputTokens: 500,
      taskType: null,
      quality: "good_enough",
      repeatedPrefixShare: 0.6,
      batchableShare: null,
      inferred: ["repeatedPrefixShare", "quality"],
    },
  ],
};

const completeLine: ReviewLine = {
  id: "review-1",
  label: "Support chat",
  modelId: "gpt-6.2-sol",
  requestsPerMonth: "40000",
  avgInputTokens: "2000",
  avgOutputTokens: "500",
  taskType: "chat",
  quality: "good_enough",
  repeatedPrefixShare: "60",
  batchableShare: "20",
  inferred: ["avgInputTokens"],
};

describe("intake review mapping", () => {
  it("turns nulls into empty strings and shares into percentages", () => {
    const [line] = toReviewLines(intake);

    expect(line).toMatchObject({
      id: "review-1",
      modelId: "",
      requestsPerMonth: "",
      avgInputTokens: "",
      avgOutputTokens: "500",
      taskType: "",
      quality: "good_enough",
      repeatedPrefixShare: "60",
      batchableShare: "",
      inferred: ["repeatedPrefixShare", "quality"],
    });
  });

  it("lists every field the user still has to decide", () => {
    const [line] = toReviewLines(intake);
    expect(missingReviewFields(line)).toEqual([
      "modelId",
      "requestsPerMonth",
      "avgInputTokens",
      "taskType",
      "batchableShare",
    ]);
    expect(missingReviewFields(completeLine)).toEqual([]);
  });

  it("derives the provider from the chosen model", () => {
    expect(providerForReviewLine(completeLine)).toBe("openai");
    expect(
      providerForReviewLine({ ...completeLine, modelId: "claude-sonnet-5-5" }),
    ).toBe("anthropic");
  });

  it("converts a complete review into a draft the shared validator accepts", () => {
    const draft = reviewToDraft([completeLine]);
    const result = validateDraft(draft);

    expect(result.ok).toBe(true);
    expect(result.workload?.lines[0]).toMatchObject({
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 40_000,
      repeatedPrefixShare: 0.6,
      batchableShare: 0.2,
    });
  });

  it("blocks confirmation of an incomplete review", () => {
    const [line] = toReviewLines(intake);
    expect(missingReviewFields(line).length).toBeGreaterThan(0);
  });

  it("flags an empty label as needing input once the user clears it", () => {
    expect(missingReviewFields({ ...completeLine, label: "   " })).toEqual([
      "label",
    ]);
  });

  it("namespaces review DOM ids so they cannot collide with the manual form", () => {
    expect(reviewFieldDomId("review-1", "modelId")).toBe(
      "intake-field-review-1-modelId",
    );
    expect(reviewFieldDomId("review-1", "modelId")).not.toContain(
      "field-line-1",
    );
  });
});
