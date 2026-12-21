import { describe, expect, it } from "vitest";
import { checkRateLimit, rateLimitKey } from "@/lib/guards/rateLimit";
import { FakeRedis } from "../helpers/fakeRedis";

describe("per-IP rate limiter", () => {
  it("allows exactly the limit, then blocks", async () => {
    const redis = new FakeRedis();
    const options = {
      key: rateLimitKey("intake", "203.0.113.9"),
      limit: 3,
      windowSeconds: 3_600,
    };

    const results = [];
    for (let index = 0; index < 4; index += 1) {
      results.push(await checkRateLimit(redis, options));
    }

    expect(results.map((result) => result.allowed)).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(results[3]).toMatchObject({ count: 4, limit: 3 });
  });

  it("keeps separate buckets per IP and scope", async () => {
    const redis = new FakeRedis();
    const base = { limit: 1, windowSeconds: 3_600 };

    expect(
      (
        await checkRateLimit(redis, {
          ...base,
          key: rateLimitKey("intake", "198.51.100.1"),
        })
      ).allowed,
    ).toBe(true);
    expect(
      (
        await checkRateLimit(redis, {
          ...base,
          key: rateLimitKey("intake", "198.51.100.2"),
        })
      ).allowed,
    ).toBe(true);
    expect(
      (
        await checkRateLimit(redis, {
          ...base,
          key: rateLimitKey("lead", "198.51.100.1"),
        })
      ).allowed,
    ).toBe(true);
    expect(
      (
        await checkRateLimit(redis, {
          ...base,
          key: rateLimitKey("intake", "198.51.100.1"),
        })
      ).allowed,
    ).toBe(false);
  });

  it("propagates Redis failures so the route can fail closed", async () => {
    const redis = new FakeRedis();
    redis.failNext = true;
    await expect(
      checkRateLimit(redis, {
        key: rateLimitKey("intake", "203.0.113.9"),
        limit: 3,
        windowSeconds: 3_600,
      }),
    ).rejects.toThrow("redis unavailable");
  });
});
