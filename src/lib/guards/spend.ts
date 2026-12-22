import type { RedisClient } from "./redis";

/**
 * Daily LLM spend cap using a reservation, not post-hoc counting.
 *
 * Money is stored as integer micro-USD (1e-6 USD) to avoid float drift.
 * Because a price is USD per 1M tokens, the micro-USD cost of N tokens is
 * exactly N * pricePerMTok, which keeps the arithmetic integral and easy to
 * audit.
 *
 * Flow:
 *   1. reserve() atomically checks `spent + worstCase <= cap` and increments
 *      the counter before the LLM is called. If the check fails, no call.
 *   2. reconcile() replaces the reservation with the provider-reported usage.
 *      It records the full actual cost even when that exceeds the reservation;
 *      the counter may then sit above the cap, which blocks further calls
 *      rather than silently under-counting real provider spend.
 *   3. If the process dies between 1 and 2, the reservation key expires and
 *      the spend counter keeps the worst-case amount. Conservative by design.
 *
 * Both scripts are atomic in Redis, so concurrent requests cannot jointly
 * overshoot the cap.
 */

export const RESERVE_SCRIPT = `-- frugai:spend-reserve
local spent = tonumber(redis.call('GET', KEYS[1]) or '0')
local amount = tonumber(ARGV[1])
local cap = tonumber(ARGV[2])
local resTtl = tonumber(ARGV[3])
local spendTtl = tonumber(ARGV[4])
if amount == nil or amount <= 0 then
  return 0
end
if spent + amount > cap then
  return 0
end
redis.call('INCRBY', KEYS[1], amount)
redis.call('EXPIRE', KEYS[1], spendTtl)
redis.call('SET', KEYS[2], amount, 'EX', resTtl)
return 1
`;

/**
 * The daily counter outlives the UTC day so a late reconciliation cannot
 * recreate a fresh key and reset spend. The date is in the key, so a new day
 * starts at zero automatically.
 */
export const DAILY_COUNTER_TTL_SECONDS = 60 * 60 * 48;

export const RECONCILE_SCRIPT = `-- frugai:spend-reconcile
local reserved = tonumber(redis.call('GET', KEYS[2]) or '0')
if reserved == 0 then
  return 0
end
local actual = tonumber(ARGV[1])
if actual == nil or actual < 0 then
  actual = 0
end
local delta = actual - reserved
if delta ~= 0 then
  redis.call('INCRBY', KEYS[1], delta)
end
redis.call('DEL', KEYS[2])
return 1
`;

/** The daily counter key. Date is UTC, YYYY-MM-DD. */
export function spendKey(date: string): string {
  return `frugai:llm:spend:${date}`;
}

/** One key per in-flight call so reconciliation refunds exactly that amount. */
export function reservationKey(date: string, id: string): string {
  return `frugai:llm:res:${date}:${id}`;
}

export function usdToMicroUsd(usd: number): number {
  if (!Number.isFinite(usd) || usd <= 0) return 0;
  return Math.ceil(usd * 1_000_000);
}

export interface SpendReservation {
  id: string;
  amountMicroUsd: number;
}

export interface ReserveSpendOptions {
  date: string;
  id: string;
  amountMicroUsd: number;
  capMicroUsd: number;
  ttlSeconds: number;
}

/**
 * Reserve the worst-case cost of one LLM call. Returns null when the
 * reservation would exceed the cap (or the amount is invalid).
 * Throws if Redis is unavailable; callers must fail closed.
 */
export async function reserveSpend(
  redis: RedisClient,
  options: ReserveSpendOptions,
): Promise<SpendReservation | null> {
  const result = await redis.eval<number>(
    RESERVE_SCRIPT,
    [spendKey(options.date), reservationKey(options.date, options.id)],
    [
      options.amountMicroUsd,
      options.capMicroUsd,
      options.ttlSeconds,
      DAILY_COUNTER_TTL_SECONDS,
    ],
  );
  if (result !== 1) return null;
  return { id: options.id, amountMicroUsd: options.amountMicroUsd };
}

/**
 * Replace a reservation with the actual reported cost. Idempotent: the
 * reservation key is deleted, so a second call is a no-op. If actual usage
 * exceeds the reservation the difference is charged too, so a bad estimate
 * cannot leave real provider spend uncounted; the resulting counter may exceed
 * the cap, which blocks all further reservations for the day.
 */
export async function reconcileSpend(
  redis: RedisClient,
  options: {
    date: string;
    reservation: SpendReservation;
    actualMicroUsd: number;
  },
): Promise<void> {
  const actual = Math.max(0, Math.ceil(options.actualMicroUsd));
  await redis.eval<number>(
    RECONCILE_SCRIPT,
    [
      spendKey(options.date),
      reservationKey(options.date, options.reservation.id),
    ],
    [actual],
  );
}
