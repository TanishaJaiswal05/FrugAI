/**
 * Minimal Upstash Redis REST client. Server-only.
 *
 * We deliberately do not add `@upstash/redis`: the guards need one command
 * (EVAL) plus JSON over HTTP, and a tiny injectable client keeps tests
 * network-free. Upstash's REST API accepts commands as a JSON array:
 *   ["EVAL", script, numkeys, ...keys, ...args]
 *
 * Never import this module from a client component: the token is a secret.
 */

export interface RedisClient {
  eval<T = unknown>(
    script: string,
    keys: string[],
    args: (string | number)[],
  ): Promise<T>;
}

export interface UpstashRedisOptions {
  url: string;
  token: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Guards must fail fast. If Redis takes longer than this, the request falls
 * back to the manual form instead of holding a serverless invocation open.
 */
const REDIS_TIMEOUT_MS = 2_000;

export function createUpstashRedis(options: UpstashRedisOptions): RedisClient {
  const fetchImpl = options.fetchImpl ?? fetch;
  const endpoint = options.url.replace(/\/+$/, "");

  return {
    async eval<T>(
      script: string,
      keys: string[],
      args: (string | number)[],
    ): Promise<T> {
      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${options.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(["EVAL", script, keys.length, ...keys, ...args]),
        signal: AbortSignal.timeout(options.timeoutMs ?? REDIS_TIMEOUT_MS),
        cache: "no-store",
      });

      if (!response.ok) {
        // Status only: never include the command, keys or token in an error.
        throw new Error(`Redis command failed with status ${response.status}`);
      }

      const payload = (await response.json()) as {
        result?: unknown;
        error?: string;
      };
      if (payload.error) {
        throw new Error("Redis command failed");
      }
      return payload.result as T;
    },
  };
}

/**
 * Read the Upstash REST credentials. Returns null when either is missing or
 * the URL is not HTTPS, which makes the route fail closed (manual form).
 */
export function readUpstashConfig(
  env: Record<string, string | undefined> = process.env,
): { url: string; token: string } | null {
  const url = env.UPSTASH_REDIS_REST_URL?.trim();
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  if (!/^https:\/\//i.test(url)) return null;
  return { url, token };
}
