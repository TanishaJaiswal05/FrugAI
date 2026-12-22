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

  it("accepts a line where every optional value is null", () => {
    const sparse = {
      ...validLine,
      modelId: null,
      requestsPerMonth: null,
      avgInputTokens: null,
      avgOutputTokens: null,
      taskType: null,
      quality: null,
      repeatedPrefixShare: null,
      batchableShare: null,
      inferred: [],
    };
    const result = parseIntakeOutput(JSON.stringify({ lines: [sparse] }));
    expect(result.ok).toBe(true);
  });

  it("rejects a negative share and a negative request count", () => {
    const badShare = parseIntakeOutput(
      JSON.stringify({ lines: [{ ...validLine, repeatedPrefixShare: -0.1 }] }),
    );
    const badCount = parseIntakeOutput(
      JSON.stringify({ lines: [{ ...validLine, requestsPerMonth: -1 }] }),
    );
    expect(badShare).toMatchObject({ ok: false, reason: "schema_mismatch" });
    expect(badCount).toMatchObject({ ok: false, reason: "schema_mismatch" });
  });

  it("rejects an empty lines array", () => {
    const result = parseIntakeOutput(JSON.stringify({ lines: [] }));
    expect(result).toMatchObject({ ok: false, reason: "schema_mismatch" });
  });

  it("rejects more than 10 lines", () => {
    const lines = Array.from({ length: 11 }, () => validLine);
    const result = parseIntakeOutput(JSON.stringify({ lines }));
    expect(result).toMatchObject({ ok: false, reason: "schema_mismatch" });
  });

  it("rejects unexpected extra fields instead of silently accepting them", () => {
    const withExtra = {
      ...validLine,
      surprise: "ignore this",
      cost: 12.34,
    };
    const lineExtra = parseIntakeOutput(
      JSON.stringify({ lines: [withExtra] }),
    );
    const responseExtra = parseIntakeOutput(
      JSON.stringify({ lines: [validLine], note: "extra" }),
    );

    expect(lineExtra).toMatchObject({ ok: false, reason: "schema_mismatch" });
    expect(responseExtra).toMatchObject({ ok: false, reason: "schema_mismatch" });
  });

  it("rejects an inferred entry that is not a real field name", () => {
    const result = parseIntakeOutput(
      JSON.stringify({
        lines: [{ ...validLine, inferred: ["favouriteColour"] }],
      }),
    );
    expect(result).toMatchObject({ ok: false, reason: "schema_mismatch" });
  });
});
