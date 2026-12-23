import { createUpstashRedis, readUpstashConfig } from "@/lib/guards/redis";
import { createLlmClient } from "@/lib/intake/client";
import { readIntakeConfig } from "@/lib/intake/config";
import { createIntakeHandler } from "@/lib/intake/handler";

/**
 * POST /api/intake  { description: string }
 *
 * The LLM only turns plain English into structured workload lines. Cost maths
 * stays in deterministic code, and every failure returns
 * { ok: false, fallback: "manual", message } so the UI shows the manual form.
 *
 * Dependencies are resolved per request so a local env change takes effect
 * without a rebuild, and so the handler itself stays testable.
 *
 * Note: no `runtime` segment config here. Cache Components (enabled in this
 * Next version) rejects it, and the default runtime is already Node.js.
 */

/**
 * The LLM client aborts after 15 seconds and returns a manual-form fallback.
 * Give the route 30 seconds so the timeout response has time to complete
 * instead of the platform killing the function mid-fallback.
 */
export const maxDuration = 30;

export async function POST(request: Request) {
  const config = readIntakeConfig();
  const redisConfig = readUpstashConfig();
  const handler = createIntakeHandler({
    llm: config ? createLlmClient(config) : null,
    redis: redisConfig ? createUpstashRedis(redisConfig) : null,
    pricing: config?.pricing ?? null,
  });
  return handler(request);
}
