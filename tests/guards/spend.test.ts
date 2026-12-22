import { describe, expect, it } from "vitest";
import {
  reconcileSpend,
  reservationKey,
  reserveSpend,
  spendKey,
} from "@/lib/guards/spend";
import { FakeRedis } from "../helpers/fakeRedis";

const DATE = "2026-12-21";

function options(overrides: Partial<Parameters<typeof reserveSpend>[1]> = {}) {
  return {
    date: DATE,
    id: "reservation-1",
    amountMicroUsd: 1_000,
    capMicroUsd: 5_000,
    ttlSeconds: 60,
    ...overrides,
  };
}

describe("daily spend cap", () => {
  it("reserves worst-case cost under the cap and records it atomically", async () => {
    const redis = new FakeRedis();
    const reservation = await reserveSpend(redis, options());

    expect(reservation).toEqual({ id: "reservation-1", amountMicroUsd: 1_000 });
    expect(redis.spendMicroUsd(DATE)).toBe(1_000);
    expect(redis.get(reservationKey(DATE, "reservation-1"))).toBe("1000");
  });

  it("allows a reservation that exactly fills the cap and refuses the next one", async () => {
    const redis = new FakeRedis();
    const first = await reserveSpend(
      redis,
      options({ id: "a", amountMicroUsd: 5_000, capMicroUsd: 5_000 }),
    );
    const second = await reserveSpend(
      redis,
      options({ id: "b", amountMicroUsd: 1, capMicroUsd: 5_000 }),
    );

    expect(first).not.toBeNull();
    expect(second).toBeNull();
    expect(redis.spendMicroUsd(DATE)).toBe(5_000);
    expect(redis.has(reservationKey(DATE, "b"))).toBe(false);
  });

  it("reconciles a reservation down to the reported usage", async () => {
    const redis = new FakeRedis();
    const reservation = await reserveSpend(redis, options());
    expect(reservation).not.toBeNull();
    if (!reservation) return;

    await reconcileSpend(redis, {
      date: DATE,
      reservation,
      actualMicroUsd: 250,
    });

    expect(redis.spendMicroUsd(DATE)).toBe(250);
    expect(redis.has(reservationKey(DATE, "reservation-1"))).toBe(false);
  });

  it("records actual usage above the reservation so real spend is never under-counted", async () => {
    const redis = new FakeRedis();
    const reservation = await reserveSpend(redis, options());
    if (!reservation) throw new Error("expected a reservation");

    await reconcileSpend(redis, {
      date: DATE,
      reservation,
      actualMicroUsd: 99_999,
    });

    expect(redis.spendMicroUsd(DATE)).toBe(99_999);
    // The counter is now above the cap, so the next reservation is refused.
    const next = await reserveSpend(
      redis,
      options({ id: "after-overage", amountMicroUsd: 1, capMicroUsd: 5_000 }),
    );
    expect(next).toBeNull();
  });

  it("is idempotent: a second reconcile does nothing", async () => {
    const redis = new FakeRedis();
    const reservation = await reserveSpend(redis, options());
    if (!reservation) throw new Error("expected a reservation");

    await reconcileSpend(redis, { date: DATE, reservation, actualMicroUsd: 250 });
    await reconcileSpend(redis, { date: DATE, reservation, actualMicroUsd: 900 });

    expect(redis.spendMicroUsd(DATE)).toBe(250);
  });

  it("keeps concurrent reservations from exceeding the cap", async () => {
    const redis = new FakeRedis();
    const attempts = await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        reserveSpend(
          redis,
          options({
            id: `concurrent-${index}`,
            amountMicroUsd: 300,
            capMicroUsd: 1_000,
          }),
        ),
      ),
    );

    const granted = attempts.filter((attempt) => attempt !== null);
    expect(granted).toHaveLength(3);
    expect(redis.spendMicroUsd(DATE)).toBe(900);
    expect(redis.spendMicroUsd(DATE)).toBeLessThanOrEqual(1_000);
  });

  it("uses a separate counter per UTC day", async () => {
    const redis = new FakeRedis();
    await reserveSpend(redis, options({ id: "a", amountMicroUsd: 900 }));
    await reserveSpend(
      redis,
      options({ id: "b", date: "2026-12-22", amountMicroUsd: 900 }),
    );

    expect(redis.spendMicroUsd("2026-12-21")).toBe(900);
    expect(redis.spendMicroUsd("2026-12-22")).toBe(900);
    expect(redis.has(spendKey("2026-12-21"))).toBe(true);
  });

  it("propagates Redis failures so the route can fail closed", async () => {
    const redis = new FakeRedis();
    redis.failNext = true;
    await expect(reserveSpend(redis, options())).rejects.toThrow(
      "redis unavailable",
    );
  });
});
