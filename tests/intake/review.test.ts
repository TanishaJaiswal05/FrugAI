import { describe, expect, it } from "vitest";
import type { IntakeResponse } from "@/lib/schemas";
import {
  fillTypicalValues,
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
  assumed: [],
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

  it("fills only blank token and share fields and marks them as assumed", () => {
    const [line] = toReviewLines(intake);
    const filled = fillTypicalValues({ ...line, taskType: "chat" });

    expect(filled).toMatchObject({
      avgInputTokens: "2000",
      avgOutputTokens: "500", // stated by the user, kept
      repeatedPrefixShare: "60", // read by the AI, kept
      batchableShare: "0", // unknown, so it can't create a saving
      assumed: ["avgInputTokens", "batchableShare"],
    });
    expect(missingReviewFields(filled)).toEqual([
      "modelId",
      "requestsPerMonth",
    ]);
  });

  it("does not guess tokens without a task type, and is safe to run twice", () => {
    const [line] = toReviewLines(intake);
    const once = fillTypicalValues(line);
    expect(once.avgInputTokens).toBe("");
    expect(fillTypicalValues(once)).toEqual(once);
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
