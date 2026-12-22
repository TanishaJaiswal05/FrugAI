import { describe, expect, it } from "vitest";
import { readIntakeConfig } from "@/lib/intake/config";

const COMPLETE_ENV: Record<string, string | undefined> = {
  LLM_API_KEY: "test-key",
  LLM_MODEL: "test-model",
  LLM_BASE_URL: "https://api.example.com/v1/",
  LLM_INPUT_USD_PER_MTOK: "0.3",
  LLM_OUTPUT_USD_PER_MTOK: "1.2",
  LLM_PRICING_SOURCE_URL: "https://example.com/official-pricing",
  LLM_PRICING_CHECKED_ON: "2026-12-21",
};

describe("intake config", () => {
  it("reads a complete config and strips the trailing slash", () => {
    const config = readIntakeConfig({ ...COMPLETE_ENV });

    expect(config).toEqual({
      baseUrl: "https://api.example.com/v1",
      apiKey: "test-key",
      model: "test-model",
      responseFormat: "json_object",
      pricing: {
        inputPerMTok: 0.3,
        outputPerMTok: 1.2,
        sourceUrl: "https://example.com/official-pricing",
        checkedOn: "2026-12-21",
      },
    });
  });

  it("returns null when the key, model or verified pricing is missing", () => {
    for (const key of [
      "LLM_API_KEY",
      "LLM_MODEL",
      "LLM_INPUT_USD_PER_MTOK",
      "LLM_OUTPUT_USD_PER_MTOK",
      "LLM_PRICING_SOURCE_URL",
      "LLM_PRICING_CHECKED_ON",
    ] as const) {
      const env = { ...COMPLETE_ENV };
      delete env[key];
      expect(readIntakeConfig(env)).toBeNull();
    }
  });

  it("rejects zero, negative or malformed prices and dates", () => {
    expect(
      readIntakeConfig({ ...COMPLETE_ENV, LLM_INPUT_USD_PER_MTOK: "0" }),
    ).toBeNull();
    expect(
      readIntakeConfig({ ...COMPLETE_ENV, LLM_OUTPUT_USD_PER_MTOK: "-1" }),
    ).toBeNull();
    expect(
      readIntakeConfig({ ...COMPLETE_ENV, LLM_INPUT_USD_PER_MTOK: "free" }),
    ).toBeNull();
    expect(
      readIntakeConfig({ ...COMPLETE_ENV, LLM_PRICING_CHECKED_ON: "yesterday" }),
    ).toBeNull();
  });

  it("rejects an official pricing source that is not HTTPS and impossible dates", () => {
    expect(
      readIntakeConfig({
        ...COMPLETE_ENV,
        LLM_PRICING_SOURCE_URL: "http://example.com/pricing",
      }),
    ).toBeNull();
    expect(
      readIntakeConfig({
        ...COMPLETE_ENV,
        LLM_PRICING_SOURCE_URL: "not a url",
      }),
    ).toBeNull();
    expect(
      readIntakeConfig({ ...COMPLETE_ENV, LLM_PRICING_CHECKED_ON: "2026-02-30" }),
    ).toBeNull();
  });

  it("requires HTTPS for remote hosts but allows a local model server", () => {
    expect(
      readIntakeConfig({ ...COMPLETE_ENV, LLM_BASE_URL: "http://api.example.com/v1" }),
    ).toBeNull();
    expect(
      readIntakeConfig({ ...COMPLETE_ENV, LLM_BASE_URL: "http://localhost:11434/v1" }),
    ).toMatchObject({ baseUrl: "http://localhost:11434/v1" });
    expect(
      readIntakeConfig({ ...COMPLETE_ENV, LLM_BASE_URL: "http://127.0.0.1:8080/v1" }),
    ).toMatchObject({ baseUrl: "http://127.0.0.1:8080/v1" });
  });

  it("defaults the base URL and supports turning JSON mode off", () => {
    const env = { ...COMPLETE_ENV, LLM_BASE_URL: "", LLM_RESPONSE_FORMAT: "none" };
    expect(readIntakeConfig(env)).toMatchObject({
      baseUrl: "https://api.openai.com/v1",
      responseFormat: "none",
    });
  });
});
