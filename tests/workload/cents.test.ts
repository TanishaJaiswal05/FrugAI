import { describe, expect, it } from "vitest";
import { allocateCents } from "@/lib/workload/cents";
import { formatUsd } from "@/lib/workload/labels";

const toCents = (values: number[]) => values.map((v) => Math.round(v * 100));
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe("allocateCents", () => {
  it("makes displayed lever savings add up to the displayed total", () => {
    // Values shaped like the "Support copilot" example, where rounding each
    // bar on its own showed $1,076.87 against a $1,076.86 total.
    const levers = [347.7564, 598.4954, 55.2964, 29.5152, 45.7941];
    const total = sum(levers);
    expect(formatUsd(total)).toBe("$1,076.86");
    expect(sum(toCents(levers.map((v) => Math.round(v * 100) / 100)))).toBe(107687);

    const shown = allocateCents(levers, total);
    expect(sum(toCents(shown))).toBe(Math.round(total * 100));
  });

  it("moves each part by at most one cent from its own rounding", () => {
    const parts = [0.333, 0.333, 0.334, 10.005, 2.4949];
    const shown = allocateCents(parts, sum(parts));
    shown.forEach((value, i) => {
      expect(Math.abs(value - parts[i])).toBeLessThan(0.01 + 1e-9);
    });
    expect(sum(toCents(shown))).toBe(Math.round(sum(parts) * 100));
  });

  it("leaves parts alone when they already add up", () => {
    expect(allocateCents([1.25, 2.5, 0], 3.75)).toEqual([1.25, 2.5, 0]);
  });

  it("handles zero and empty input", () => {
    expect(allocateCents([], 0)).toEqual([]);
    expect(allocateCents([0, 0], 0)).toEqual([0, 0]);
  });
});
