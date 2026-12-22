import { isIP } from "node:net";
import { LIMITS } from "../guards/limits";
import { checkRateLimit, rateLimitKey } from "../guards/rateLimit";
import type { RedisClient } from "../guards/redis";
import {
  reconcileSpend,
  reserveSpend,
  usdToMicroUsd,
  type SpendReservation,
} from "../guards/spend";
import { usageCostMicroUsd, worstCaseCostMicroUsd } from "./budget";
import { LlmError, type LlmClient } from "./client";
import type { IntakePricing } from "./config";
import { buildIntakePrompt } from "./prompt";
import { postProcessIntake } from "./resolve";
import { parseIntakeOutput } from "./validate";

/**
 * POST /api/intake handler, injectable for tests.
 *
 * Pipeline (order matters):
 *   1. cap the read body at 16 KiB, parse JSON, reject non-string / empty
 *   2. per-IP rate limit
 *   3. max input length (reject, never truncate)
 *   4. reserve worst-case spend against the daily cap
 *   5. call the LLM with a timeout
 *   6. reconcile the reservation with reported usage (if any)
 *   7. validate + deterministically post-process
 *
 * Every failure returns { ok: false, fallback: "manual", message } so the UI
 * can show the manual form. Redis or LLM misconfiguration fails closed: no
 * guard, no LLM call.
 */

export interface IntakeDeps {
  llm: LlmClient | null;
  redis: RedisClient | null;
  pricing: IntakePricing | null;
  now?: () => Date;
  newId?: () => string;
}

const RATE_WINDOW_SECONDS = 60 * 60;
/** Generous for 1500 characters plus JSON overhead, small enough to reject junk. */
const MAX_BODY_BYTES = 16_384;

const MESSAGES = {
  invalid: "Type a sentence or two about your workload, then try again.",
  rateLimited:
    "You've reached the AI intake limit for this hour. The manual form below works the same way.",
  paused:
    "AI intake is paused for today to stay inside this free tool's budget. The manual form below works the same way.",
  unavailable:
    "AI intake is unavailable right now. The manual form below works the same way.",
  timeout:
    "The AI took too long to answer. The manual form below works the same way.",
  unreadable:
    "The AI's answer could not be read safely. The manual form below works the same way.",
} as const;

function failure(status: number, message: string, paused = false): Response {
  return Response.json(
    {
      ok: false,
      fallback: "manual",
      message,
      ...(paused ? { paused: true } : {}),
    },
    { status },
  );
}

function tooLong(length: number): string {
  const max = LIMITS.maxIntakeChars.toLocaleString("en-US");
  const actual = length.toLocaleString("en-US");
  return `That description is ${actual} characters. Keep it to ${max} or fewer, or use the manual form below.`;
}

function bodyTooLarge(): string {
  return `That request is too large. Keep the description to ${LIMITS.maxIntakeChars.toLocaleString(
    "en-US",
  )} characters or fewer, or use the manual form below.`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Read the request body while enforcing the byte cap. A declared
 * content-length is only a fast path: chunked or lying requests are capped by
 * the bytes actually read. Returns null when the body exceeds maxBytes.
 */
async function readBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // The body is already unusable; the 413 response is what matters.
        }
        return null;
      }
      chunks.push(value);
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Already released or cancelled.
    }
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function normalizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value || value.length > 64) return null;

  // IPv4, optionally with a port: 203.0.113.5:51234
  const ipv4 = /^(\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?$/.exec(value);
  if (ipv4) return isIP(ipv4[1]) === 4 ? ipv4[1] : null;

  // Bracketed IPv6, optionally with a port: [2001:db8::1]:443
  const bracketed = /^\[([0-9a-f:]+)\](?::\d+)?$/i.exec(value);
  if (bracketed) {
    return isIP(bracketed[1]) === 6 ? bracketed[1].toLowerCase() : null;
  }

  const bare = value.replace(/^::ffff:/i, "");
  return isIP(bare) ? bare.toLowerCase() : null;
}

function firstForwardedIp(header: string | null): string | null {
  if (!header) return null;
  const first = header.split(",")[0]?.trim();
  return normalizeIp(first);
}

/**
 * Resolve the client IP for rate limiting.
 *
 * On Vercel, `x-vercel-forwarded-for` is set by the platform and survives a
 * proxy in front of Vercel; `x-forwarded-for` is overwritten by Vercel unless
 * the Enterprise trusted-proxy feature is enabled. Prefer
 * `x-vercel-forwarded-for`, then fall back to the first `x-forwarded-for`
 * entry and `x-real-ip`. If none is usable, all such requests share the
 * "unknown" bucket, which is stricter, not looser. Never use this value for
 * authorization.
 */
export function getClientIp(request: Request): string {
  return (
    firstForwardedIp(request.headers.get("x-vercel-forwarded-for")) ??
    firstForwardedIp(request.headers.get("x-forwarded-for")) ??
    normalizeIp(request.headers.get("x-real-ip")) ??
    "unknown"
  );
}

export function createIntakeHandler(deps: IntakeDeps) {
  return async function handleIntake(request: Request): Promise<Response> {
    // Reject an oversized declared body before reading it. 1500 characters
    // cannot legitimately need more than 16 KiB of JSON.
    const declaredHeader = request.headers.get("content-length");
    if (declaredHeader !== null) {
      const declaredLength = Number(declaredHeader);
      if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
        return failure(413, bodyTooLarge());
      }
    }

    // 1. Read with a hard byte cap (covers chunked/missing/lying headers),
    // then parse the JSON body.
    let rawBody: string | null;
    try {
      rawBody = await readBodyWithLimit(request, MAX_BODY_BYTES);
    } catch {
      return failure(400, MESSAGES.invalid);
    }
    if (rawBody === null) return failure(413, bodyTooLarge());
    let payload: unknown;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return failure(400, MESSAGES.invalid);
    }
    const description =
      isRecord(payload) && typeof payload.description === "string"
        ? payload.description.trim()
        : "";
    if (!description) return failure(400, MESSAGES.invalid);

    // 2. Rate limit. No Redis means no guard, so no LLM call.
    if (!deps.redis) return failure(503, MESSAGES.unavailable);
    let rate;
    try {
      rate = await checkRateLimit(deps.redis, {
        key: rateLimitKey("intake", getClientIp(request)),
        limit: LIMITS.intakePerIpPerHour,
        windowSeconds: RATE_WINDOW_SECONDS,
      });
    } catch {
      return failure(503, MESSAGES.unavailable);
    }
    if (!rate.allowed) return failure(429, MESSAGES.rateLimited);

    // 3. Length limit: reject, do not silently truncate.
    if (description.length > LIMITS.maxIntakeChars) {
      return failure(413, tooLong(description.length));
    }

    // 4. Pricing and LLM must be configured before we can reserve a cost.
    if (!deps.llm || !deps.pricing) return failure(503, MESSAGES.unavailable);

    const prompt = buildIntakePrompt(description);
    const now = deps.now?.() ?? new Date();
    const date = now.toISOString().slice(0, 10);
    const capMicroUsd = usdToMicroUsd(LIMITS.dailyLlmBudgetUsd);

    let reservation: SpendReservation | null;
    try {
      reservation = await reserveSpend(deps.redis, {
        date,
        id: deps.newId?.() ?? globalThis.crypto.randomUUID(),
        amountMicroUsd: worstCaseCostMicroUsd(prompt, deps.pricing),
        capMicroUsd,
        ttlSeconds: LIMITS.llmReservationTtlSeconds,
      });
    } catch {
      return failure(503, MESSAGES.unavailable);
    }
    if (!reservation) return failure(503, MESSAGES.paused, true);

    // 5. Call the LLM with its own timeout.
    let completion;
    try {
      completion = await deps.llm.complete({
        system: prompt.system,
        user: prompt.user,
      });
    } catch (error) {
      // The reservation is intentionally left in place: the provider may
      // still bill for a timed-out or half-finished request. Under-counting
      // spend is the one failure mode we refuse.
      if (error instanceof LlmError && error.reason === "timeout") {
        return failure(504, MESSAGES.timeout);
      }
      return failure(502, MESSAGES.unreadable);
    }

    // 6. Reconcile with reported usage, then validate the output.
    if (completion.usage) {
      try {
        await reconcileSpend(deps.redis, {
          date,
          reservation,
          actualMicroUsd: usageCostMicroUsd(completion.usage, deps.pricing),
        });
      } catch {
        // Keep the worst-case reservation. Never spend without a guard.
      }
    }

    const parsed = parseIntakeOutput(completion.text);
    if (!parsed.ok) return failure(502, MESSAGES.unreadable);

    return Response.json(
      { ok: true, lines: postProcessIntake(parsed.data).lines },
      { status: 200 },
    );
  };
}
