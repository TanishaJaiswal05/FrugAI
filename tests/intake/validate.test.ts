import { describe, expect, it } from "vitest";
import { parseIntakeOutput } from "@/lib/intake/validate";

const validLine = {
  label: "Support bot",
  modelId: null,
  requestsPerMonth: 40_000,
  avgInputTokens: null,
  avgOutputTokens: null,
  taskType: "chat",
  quality: "good_enough",
  repeatedPrefixShare: 0.6,
  batchableShare: 0,
  inferred: ["repeatedPrefixShare", "quality"],
};

describe("intake output validation", () => {
  it("accepts valid JSON, including when wrapped in code fences", () => {
    const raw = "```json\n" + JSON.stringify({ lines: [validLine] }) + "\n```";
    const result = parseIntakeOutput(raw);
    expect(result.ok).toBe(true);
  });

  it("rejects text that is not JSON", () => {
    const result = parseIntakeOutput("Sure! Here is your workload.");
    expect(result).toMatchObject({ ok: false, reason: "invalid_json" });
  });

  it("rejects JSON that breaks the schema (bad task type, share > 1)", () => {
    const bad = { ...validLine, taskType: "poetry", repeatedPrefixShare: 1.4 };
    const result = parseIntakeOutput(JSON.stringify({ lines: [bad] }));
    expect(result).toMatchObject({ ok: false, reason: "schema_mismatch" });
  });
});
