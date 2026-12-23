import { afterEach, describe, expect, it, vi } from "vitest";
import { LIMITS } from "@/lib/guards/limits";
import { LlmError, createLlmClient } from "@/lib/intake/client";
import type { IntakeConfig } from "@/lib/intake/config";

const config: IntakeConfig = {
  baseUrl: "https://api.example.com/v1",
  apiKey: "test-key",
  model: "test-model",
  responseFormat: "json_object",
  pricing: {
    inputPerMTok: 0.3,
    outputPerMTok: 1.2,
    sourceUrl: "https://example.com/pricing",
    checkedOn: "2026-12-21",
  },
};

function captureFetch(response: Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} });
    return response;
  }) as typeof fetch;
  return { calls, fetchImpl };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("OpenAI-compatible LLM client", () => {
  it("sends a bounded, low-temperature JSON request and parses usage", async () => {
    const { calls, fetchImpl } = captureFetch(
      Response.json({
        choices: [{ message: { content: '{"lines":[]}' } }],
        usage: { prompt_tokens: 120, completion_tokens: 30 },
      }),
    );
    const client = createLlmClient(config, fetchImpl);

    const result = await client.complete({ system: "system", user: "user" });

    expect(result).toEqual({
      text: '{"lines":[]}',
      usage: { inputTokens: 120, outputTokens: 30 },
    });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.example.com/v1/chat/completions");

    const body = JSON.parse(String(calls[0].init.body)) as Record<
      string,
      unknown
    >;
    expect(body).toMatchObject({
      model: "test-model",
      temperature: 0,
      max_tokens: LIMITS.maxOutputTokens,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "system" },
        { role: "user", content: "user" },
      ],
    });
    expect(
      (calls[0].init.headers as Record<string, string>).Authorization,
    ).toBe("Bearer test-key");
  });

  it("uses reasoning-model parameters on the OpenAI API", async () => {
    const { calls, fetchImpl } = captureFetch(
      Response.json({ choices: [{ message: { content: "{}" } }] }),
    );
    const client = createLlmClient(
      { ...config, baseUrl: "https://api.openai.com/v1" },
      fetchImpl,
    );

    await client.complete({ system: "s", user: "u" });

    const body = JSON.parse(String(calls[0].init.body)) as Record<
      string,
      unknown
    >;
    expect(body).toMatchObject({
      max_completion_tokens: LIMITS.maxOutputTokens,
      reasoning_effort: "none",
    });
    expect(body).not.toHaveProperty("max_tokens");
    expect(body).not.toHaveProperty("temperature");
  });

  it("uses low reasoning effort for Groq gpt-oss models", async () => {
    const { calls, fetchImpl } = captureFetch(
      Response.json({ choices: [{ message: { content: "{}" } }] }),
    );
    const client = createLlmClient(
      {
        ...config,
        baseUrl: "https://api.groq.com/openai/v1",
        model: "openai/gpt-oss-120b",
      },
      fetchImpl,
    );

    await client.complete({ system: "s", user: "u" });

    const body = JSON.parse(String(calls[0].init.body)) as Record<
      string,
      unknown
    >;
    expect(body).toMatchObject({
      max_completion_tokens: LIMITS.maxOutputTokens,
      reasoning_effort: "low",
      temperature: 0,
    });
    expect(body).not.toHaveProperty("max_tokens");
  });

  it("omits response_format when the provider does not support JSON mode", async () => {
    const { calls, fetchImpl } = captureFetch(
      Response.json({ choices: [{ message: { content: "{}" } }] }),
    );
    const client = createLlmClient(
      { ...config, responseFormat: "none" },
      fetchImpl,
    );

    await client.complete({ system: "s", user: "u" });

    const body = JSON.parse(String(calls[0].init.body)) as Record<
      string,
      unknown
    >;
    expect(body.response_format).toBeUndefined();
  });

  it("returns null usage when the provider does not report it", async () => {
    const { fetchImpl } = captureFetch(
      Response.json({ choices: [{ message: { content: "{}" } }] }),
    );
    const client = createLlmClient(config, fetchImpl);

    const result = await client.complete({ system: "s", user: "u" });
    expect(result.usage).toBeNull();
  });

  it("maps a non-2xx response to a generic http error without leaking the key", async () => {
    const { fetchImpl } = captureFetch(
      new Response("provider detail", { status: 500 }),
    );
    const client = createLlmClient(config, fetchImpl);

    const error = await client
      .complete({ system: "s", user: "u" })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(LlmError);
    expect(error).toMatchObject({ reason: "http" });
    expect(String((error as Error).message)).not.toContain("test-key");
    expect(String((error as Error).message)).not.toContain("provider detail");
  });

  it("rejects a malformed provider payload", async () => {
    const { fetchImpl } = captureFetch(
      Response.json({ choices: [{ message: { content: 42 } }] }),
    );
    const client = createLlmClient(config, fetchImpl);

    await expect(
      client.complete({ system: "s", user: "u" }),
    ).rejects.toMatchObject({ reason: "malformed" });
  });

  it("aborts at the configured timeout", async () => {
    vi.useFakeTimers();
    const fetchImpl = ((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
      });
    }) as typeof fetch;
    const client = createLlmClient(config, fetchImpl);

    const pending = client.complete({ system: "s", user: "u" });
    const assertion = expect(pending).rejects.toMatchObject({
      reason: "timeout",
    });
    await vi.advanceTimersByTimeAsync(LIMITS.llmTimeoutMs + 1);
    await assertion;
  });
});
