import type { RedisClient } from "@/lib/guards/redis";
import { RATE_LIMIT_SCRIPT } from "@/lib/guards/rateLimit";
import { RECONCILE_SCRIPT, RESERVE_SCRIPT } from "@/lib/guards/spend";

interface Entry {
  value: string;
  expiresAt: number | null;
}

/**
 * In-memory stand-in for Upstash Redis.
 *
 * Commands are queued and executed one at a time, like Redis's
 * single-threaded command loop. That is what makes the concurrent-reservation
 * test meaningful: callers overlap at the network level, but each EVAL sees
 * the committed result of the previous one.
 *
 * The Lua scripts are re-implemented in JS here. The scripts themselves are
 * flagged VERIFY BY HAND in TESTS.md; run them once against a real Upstash
 * database before deploying.
 */
export class FakeRedis implements RedisClient {
  private data = new Map<string, Entry>();
  private queue: Promise<unknown> = Promise.resolve();

  /** Simulate a Redis outage for the next command. */
  failNext = false;
  /** Every command that reached the fake, for assertions. */
  calls: { script: string; keys: string[]; args: (string | number)[] }[] = [];

  async eval<T>(
    script: string,
    keys: string[],
    args: (string | number)[],
  ): Promise<T> {
    const run = this.queue.then(() => this.execute(script, keys, args));
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run as Promise<T>;
  }

  private async execute(
    script: string,
    keys: string[],
    args: (string | number)[],
  ): Promise<unknown> {
    this.calls.push({ script, keys, args });

    if (this.failNext) {
      this.failNext = false;
      throw new Error("redis unavailable");
    }

    // Let concurrent callers queue up before the command runs.
    await Promise.resolve();

    if (script === RATE_LIMIT_SCRIPT) {
      const key = keys[0];
      const ttl = Number(args[0]);
      const current = this.read(key);
      const count = Number(current ?? 0) + 1;
      if (current == null) {
        this.write(key, String(count), ttl);
      } else {
        // Redis INCR leaves an existing TTL alone.
        this.data.set(key, {
          value: String(count),
          expiresAt: this.data.get(key)?.expiresAt ?? null,
        });
      }
      return count;
    }

    if (script === RESERVE_SCRIPT) {
      const [spendKey, reservationKey] = keys;
      const amount = Number(args[0]);
      const cap = Number(args[1]);
      const reservationTtl = Number(args[2]);
      const spendTtl = Number(args[3]);
      const spent = this.readNumber(spendKey);

      if (!Number.isFinite(amount) || amount <= 0) return 0;
      if (spent + amount > cap) return 0;

      this.write(spendKey, String(spent + amount), spendTtl);
      this.write(reservationKey, String(amount), reservationTtl);
      return 1;
    }

    if (script === RECONCILE_SCRIPT) {
      const [spendKey, reservationKey] = keys;
      const reserved = this.readNumber(reservationKey);
      if (reserved === 0) return 0;

      let actual = Number(args[0]);
      if (!Number.isFinite(actual) || actual < 0) actual = 0;
      if (actual > reserved) actual = reserved;

      const delta = actual - reserved;
      if (delta !== 0) {
        this.write(spendKey, String(this.readNumber(spendKey) + delta));
      }
      this.data.delete(reservationKey);
      return 1;
    }

    throw new Error("unsupported script");
  }

  get(key: string): string | null {
    return this.read(key);
  }

  has(key: string): boolean {
    return this.read(key) != null;
  }

  spendMicroUsd(date: string): number {
    return this.readNumber(`frugai:llm:spend:${date}`);
  }

  seed(key: string, value: string, ttlSeconds?: number): void {
    this.write(key, value, ttlSeconds);
  }

  private read(key: string): string | null {
    const entry = this.data.get(key);
    if (!entry) return null;
    if (entry.expiresAt != null && entry.expiresAt <= Date.now()) {
      this.data.delete(key);
      return null;
    }
    return entry.value;
  }

  private readNumber(key: string): number {
    return Number(this.read(key) ?? 0);
  }

  private write(key: string, value: string, ttlSeconds?: number): void {
    this.data.set(key, {
      value,
      expiresAt: ttlSeconds != null ? Date.now() + ttlSeconds * 1000 : null,
    });
  }
}
