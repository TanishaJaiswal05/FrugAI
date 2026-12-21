import { describe, expect, it } from "vitest";
import {
  postProcessIntake,
  resolveModelId,
} from "@/lib/intake/resolve";
import { WORKLOAD_LIMITS, type IntakeLine } from "@/lib/schemas";

function line(overrides: Partial<IntakeLine> = {}): IntakeLine {
  return {
    label: "Support chat",
    modelId: null,
    requestsPerMonth: 40_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    taskType: "chat",
    quality: "good_enough",
    repeatedPrefixShare: 0.6,
    batchableShare: 0,
    inferred: [],
    ...overrides,
  };
}

describe("model-name resolution", () => {
  it("resolves exact ids", () => {
    expect(resolveModelId("gpt-6.2-sol")).toBe("gpt-6.2-sol");
    expect(resolveModelId("claude-sonnet-5-5")).toBe("claude-sonnet-5-5");
  });

  it("resolves display names regardless of case and spacing", () => {
    expect(resolveModelId("GPT 6.2 Sol")).toBe("gpt-6.2-sol");
    expect(resolveModelId("claude sonnet 5.5")).toBe("claude-sonnet-5-5");
    expect(resolveModelId("Gemini 3.8 Flash")).toBe("gemini-3.8-flash");
  });

  it("resolves provider-prefixed and parenthetical display names", () => {
    expect(resolveModelId("openai/gpt-6.2-sol")).toBe("gpt-6.2-sol");
    expect(resolveModelId("Kimi K3.1 Pro")).toBe("together-kimi-k3-1-pro");
    expect(resolveModelId("Kimi K3.1 Pro (Together AI)")).toBe(
      "together-kimi-k3-1-pro",
    );
  });

  it("resolves a unique prefix such as gpt-6.2", () => {
    expect(resolveModelId("gpt-6.2")).toBe("gpt-6.2-sol");
  });

  it("returns null for an ambiguous family instead of guessing", () => {
    // Both Gemini 3.1 models start with this prefix.
    expect(resolveModelId("gemini 3.1")).toBeNull();
  });

  it("returns null for unknown names, model classes and empty values", () => {
    expect(resolveModelId("GPT-4-class")).toBeNull();
    expect(resolveModelId("some made up model")).toBeNull();
    expect(resolveModelId("")).toBeNull();
    expect(resolveModelId(null)).toBeNull();
    expect(resolveModelId(undefined)).toBeNull();
  });
});

describe("deterministic post-processing", () => {
  it("clamps numbers, shares and labels to the engine limits", () => {
    const result = postProcessIntake({
      lines: [
        line({
          label: "x".repeat(100),
          requestsPerMonth: 99_000_000_000,
          avgInputTokens: 5_000_000,
          avgOutputTokens: 900_000,
          repeatedPrefixShare: 1.4,
          batchableShare: -0.2,
        }),
      ],
    });
    const processed = result.lines[0];

    expect(processed.label).toHaveLength(WORKLOAD_LIMITS.label.maxLength);
    expect(processed.requestsPerMonth).toBe(
      WORKLOAD_LIMITS.requestsPerMonth.max,
    );
    expect(processed.avgInputTokens).toBe(WORKLOAD_LIMITS.avgInputTokens.max);
    expect(processed.avgOutputTokens).toBe(WORKLOAD_LIMITS.avgOutputTokens.max);
    expect(processed.repeatedPrefixShare).toBe(1);
    expect(processed.batchableShare).toBe(0);
  });

  it("resolves a display name and turns an unknown model into null", () => {
    const result = postProcessIntake({
      lines: [line({ modelId: "GPT 6.2 Sol" }), line({ modelId: "GPT-4-class" })],
    });

    expect(result.lines[0].modelId).toBe("gpt-6.2-sol");
    expect(result.lines[1].modelId).toBeNull();
  });

  it("deduplicates inferred and drops entries that ended up null", () => {
    const result = postProcessIntake({
      lines: [
        line({
          modelId: "GPT-4-class",
          avgInputTokens: 2_000,
          inferred: ["avgInputTokens", "avgInputTokens", "modelId"],
        }),
      ],
    });

    expect(result.lines[0].inferred).toEqual(["avgInputTokens"]);
  });

  it("trims and truncates labels, replacing a blank label", () => {
    const result = postProcessIntake({
      lines: [line({ label: "   " })],
    });
    expect(result.lines[0].label).toBe("Untitled workload");
  });
});
