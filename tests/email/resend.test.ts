import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ResendError,
  createResendClient,
  readResendConfig,
} from "@/lib/email/resend";

const CONFIG = { apiKey: "re_secret", from: "FrugAI <hello@frugai.example>" };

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

describe("Resend config", () => {
  it("reads a complete config, including a display name", () => {
    expect(
      readResendConfig({
        RESEND_API_KEY: " re_123 ",
        EMAIL_FROM: "FrugAI <hello@frugai.example>",
      }),
    ).toEqual({
      apiKey: "re_123",
      from: "FrugAI <hello@frugai.example>",
    });
  });

  it("returns null when the key or sender is missing or malformed", () => {
    expect(readResendConfig({})).toBeNull();
    expect(
      readResendConfig({ RESEND_API_KEY: "re_123", EMAIL_FROM: "" }),
    ).toBeNull();
    expect(
      readResendConfig({ RESEND_API_KEY: "", EMAIL_FROM: "hello@example.com" }),
    ).toBeNull();
    expect(
      readResendConfig({
        RESEND_API_KEY: "re_123",
        EMAIL_FROM: "not-an-email",
      }),
    ).toBeNull();
    expect(
      readResendConfig({
        RESEND_API_KEY: "re_123",
        EMAIL_FROM: "FrugAI <hello@example.com>\r\nBcc: x@y.com",
      }),
    ).toBeNull();
  });
});

describe("Resend email client", () => {
  it("posts a single-recipient message and returns the provider id", async () => {
    const { calls, fetchImpl } = captureFetch(
      Response.json({ id: "email-123" }),
    );
    const client = createResendClient(CONFIG, { fetchImpl });

    const result = await client.send({
      to: "user@example.com",
      subject: "Hello",
      text: "Plain body",
      html: "<p>HTML body</p>",
    });

    expect(result).toEqual({ id: "email-123" });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.resend.com/emails");
    expect(calls[0].init.method).toBe("POST");
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer re_secret");
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      from: "FrugAI <hello@frugai.example>",
      to: ["user@example.com"],
      subject: "Hello",
      text: "Plain body",
      html: "<p>HTML body</p>",
    });
  });

  it("hides provider details and the key in HTTP errors", async () => {
    const { fetchImpl } = captureFetch(
      new Response("bad recipient user@example.com", { status: 422 }),
    );
    const client = createResendClient(CONFIG, { fetchImpl });

    const error = await client
      .send({ to: "user@example.com", subject: "s", text: "t", html: "h" })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ResendError);
    expect((error as ResendError).reason).toBe("http");
    expect(String((error as Error).message)).not.toContain("re_secret");
    expect(String((error as Error).message)).not.toContain("user@example.com");
  });

  it("rejects a malformed provider response", async () => {
    const { fetchImpl } = captureFetch(Response.json({ nope: true }));
    const client = createResendClient(CONFIG, { fetchImpl });

    await expect(
      client.send({ to: "user@example.com", subject: "s", text: "t", html: "h" }),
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
    const client = createResendClient(CONFIG, {
      fetchImpl,
      timeoutMs: 50,
    });

    const pending = client.send({
      to: "user@example.com",
      subject: "s",
      text: "t",
      html: "h",
    });
    const assertion = expect(pending).rejects.toMatchObject({
      reason: "timeout",
    });
    await vi.advanceTimersByTimeAsync(51);
    await assertion;
  });
});
