import type { RedisClient } from "./redis";

/**
 * Fixed-window rate limiter. INCR and EXPIRE run in one Lua script so two
 * concurrent requests cannot both create a fresh window without a TTL.
 *
 * A fixed window can allow up to 2x the limit across a window boundary. That
 * is acceptable here: the daily spend cap is the hard financial guard, and a
 * burst of at most 20 intake calls is still bounded by it.
 */
export const RATE_LIMIT_SCRIPT = `-- frugai:rate-limit
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return count
`;

export interface RateLimitOptions {
  key: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  limit: number;
}

export function rateLimitKey(scope: string, ip: string): string {
  return `frugai:rl:${scope}:${ip}`;
}

/** Throws if Redis is unavailable; callers must treat that as "fail closed". */
export async function checkRateLimit(
  redis: RedisClient,
  options: RateLimitOptions,
): Promise<RateLimitResult> {
  const count = await redis.eval<number>(RATE_LIMIT_SCRIPT, [options.key], [
    options.windowSeconds,
  ]);
  return {
    allowed: count <= options.limit,
    count,
    limit: options.limit,
  };
}
