import { describe, expect, it } from "vitest";
import { EXAMPLE_WORKLOADS } from "@/lib/workload/examples";
import {
  MAX_LINES,
  createDefaultDraft,
  createLineDraft,
  defaultModelForProvider,
  errorDomId,
  fieldDomId,
  firstInvalidFieldId,
  nextLineId,
  validateDraft,
  type LineDraft,
  type WorkloadDraft,
} from "@/lib/workload/form";

function draftWith(patch: Partial<LineDraft>): WorkloadDraft {
  const base = createDefaultDraft();
  return { lines: [{ ...base.lines[0], ...patch }] };
}

describe("workload draft validation", () => {
  it("accepts the default draft and converts percent inputs to 0..1 shares", () => {
    const result = validateDraft(createDefaultDraft());
    expect(result.ok).toBe(true);
    expect(result.formErrors).toEqual([]);
    expect(result.errors).toEqual({});
    expect(result.workload?.lines).toHaveLength(1);
    const line = result.workload?.lines[0];
    expect(line).toMatchObject({
      id: "line-1",
      label: "Support assistant",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 100_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 500,
      taskType: "chat",
      quality: "good_enough",
      repeatedPrefixShare: 0.5,
      batchableShare: 0.2,
    });
  });

  it("accepts every one-click example workload", () => {
    for (const example of EXAMPLE_WORKLOADS) {
      const result = validateDraft(example.draft);
      expect(result.ok, `${example.id} should be valid`).toBe(true);
      expect(result.workload, `${example.id} should produce a workload`).not.toBeNull();
    }
  });

  it("accepts newly added lines with decimal percentages and trims labels", () => {
    const draft: WorkloadDraft = {
      lines: [
        createLineDraft("line-1", 0),
        {
          ...createDefaultDraft().lines[0],
          id: "line-2",
          label: "  Edge line  ",
          repeatedPrefixShare: "12.5",
          batchableShare: "0",
          requestsPerMonth: "0",
        },
      ],
    };
    const result = validateDraft(draft);
    expect(result.ok).toBe(true);
    expect(result.workload?.lines[1].label).toBe("Edge line");
    expect(result.workload?.lines[1].repeatedPrefixShare).toBeCloseTo(0.125, 10);
    expect(result.workload?.lines[1].requestsPerMonth).toBe(0);
  });

  it("reports inline errors for blank, non-numeric and out-of-range numbers", () => {
    const result = validateDraft(
      draftWith({
        requestsPerMonth: "",
        avgInputTokens: "1.5",
        avgOutputTokens: "-20",
        repeatedPrefixShare: "120",
        batchableShare: "abc",
      }),
    );
    expect(result.ok).toBe(false);
    expect(result.workload).toBeNull();
    const errors = result.errors["line-1"];
    expect(errors?.requestsPerMonth).toBe("Enter monthly requests.");
    expect(errors?.avgInputTokens).toBe("Enter a whole number of tokens.");
    expect(errors?.avgOutputTokens).toBe("Enter a whole number of tokens.");
    expect(errors?.repeatedPrefixShare).toBe("Enter a percentage between 0 and 100.");
    expect(errors?.batchableShare).toBe("Enter a percentage between 0 and 100.");
  });

  it("enforces upper bounds on requests, tokens and tokens per request fields", () => {
    const decimalRequests = validateDraft(draftWith({ requestsPerMonth: "10.5" }));
    expect(decimalRequests.errors["line-1"]?.requestsPerMonth).toBe(
      "Enter a whole number of requests.",
    );

    const huge = validateDraft(
      draftWith({
        requestsPerMonth: "10000000001",
        avgInputTokens: "2000001",
        avgOutputTokens: "500001",
      }),
    );
    expect(huge.ok).toBe(false);
    expect(huge.errors["line-1"]?.requestsPerMonth).toContain("10,000,000,000");
    expect(huge.errors["line-1"]?.avgInputTokens).toContain("2,000,000");
    expect(huge.errors["line-1"]?.avgOutputTokens).toContain("500,000");
  });

  it("rejects blank or over-long labels, unknown models and mismatched providers", () => {
    const blank = validateDraft(draftWith({ label: "   " }));
    expect(blank.errors["line-1"]?.label).toBe("Give this line a short name.");

    const long = validateDraft(draftWith({ label: "x".repeat(81) }));
    expect(long.errors["line-1"]?.label).toBe("Keep the name to 80 characters or fewer.");

    const unknown = validateDraft(draftWith({ modelId: "not-a-model" }));
    expect(unknown.errors["line-1"]?.modelId).toBe("Choose a model from the list.");

    const mismatch = validateDraft(
      draftWith({ provider: "anthropic", modelId: "gpt-6.2-sol" }),
    );
    expect(mismatch.errors["line-1"]?.modelId).toBe(
      "Choose a model offered by the selected provider.",
    );
  });

  it("rejects invalid enum values that bypassed the selects", () => {
    const result = validateDraft(
      draftWith({
        taskType: "poetry" as LineDraft["taskType"],
        quality: "ultra" as LineDraft["quality"],
      }),
    );
    expect(result.ok).toBe(false);
    expect(result.errors["line-1"]?.taskType).toBe("Choose a task type from the list.");
    expect(result.errors["line-1"]?.quality).toBe(
      "Choose a quality requirement from the list.",
    );
  });

  it("enforces the 1..10 line limit and duplicate line ids", () => {
    const none = validateDraft({ lines: [] });
    expect(none.ok).toBe(false);
    expect(none.formErrors).toContain("Add at least one workload line.");

    const eleven = Array.from({ length: MAX_LINES + 1 }, (_, index) => ({
      ...createDefaultDraft().lines[0],
      id: `line-${index + 1}`,
    }));
    const tooMany = validateDraft({ lines: eleven });
    expect(tooMany.ok).toBe(false);
    expect(tooMany.formErrors).toContain("Keep the workload to 10 lines or fewer.");

    const duplicate = validateDraft({
      lines: [createDefaultDraft().lines[0], createDefaultDraft().lines[0]],
    });
    expect(duplicate.ok).toBe(false);
    expect(duplicate.formErrors.join(" ")).toContain("share an id");
  });
});

describe("form helpers", () => {
  it("generates increasing line ids without colliding", () => {
    expect(nextLineId([])).toBe("line-1");
    expect(nextLineId([{ id: "line-1" }, { id: "line-4" }])).toBe("line-5");
    expect(nextLineId([{ id: "custom" }])).toBe("line-1");
  });

  it("returns provider-filtered models and a matching default", () => {
    const defaultProviderModel = defaultModelForProvider("anthropic");
    const result = validateDraft(
      draftWith({ provider: "anthropic", modelId: defaultProviderModel }),
    );
    expect(result.ok).toBe(true);
  });

  it("locates the first invalid field for focus management", () => {
    const draft = draftWith({ label: "", requestsPerMonth: "abc" });
    const result = validateDraft(draft);
    expect(firstInvalidFieldId(draft, result.errors)).toBe(fieldDomId("line-1", "label"));
    expect(errorDomId("line-1", "label")).toBe("error-line-1-label");
  });
});
