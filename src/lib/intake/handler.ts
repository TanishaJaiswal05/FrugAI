import { LIMITS } from "../guards/limits";
import { checkRateLimit, rateLimitKey } from "../guards/rateLimit";
import type { RedisClient } from "../guards/redis";
import {
  reconcileSpend,
  reserveSpend,
  usdToMicroUsd,
  type SpendReservation,
} from "../guards/spend";
import { getClientIp, isRecord, readBodyWithLimit } from "../http/request";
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

export function createIntakeHandler(deps: IntakeDeps) {
  return async function handleIntake(request: Request): Promise<Response> {
    // 1. Reject an oversized declared body before reading it. 1500 characters
    // cannot legitimately need more than 16 KiB of JSON. The streamed byte
    // cap covers chunked, missing or understated headers too.
    const declaredHeader = request.headers.get("content-length");
    if (declaredHeader !== null) {
      const declaredLength = Number(declaredHeader);
      if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
        return failure(413, bodyTooLarge());
      }
    }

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
      if (error instanceof LlmError && error.reason === "http") {
        return failure(502, MESSAGES.unavailable);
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

// Re-exported for existing callers/tests; implementation lives in http/request.
export { getClientIp };
