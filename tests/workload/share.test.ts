import { describe, expect, it } from "vitest";
import { shareLinks, shareText } from "@/lib/workload/share";

const BIG = {
  baselineMonthlyUsd: 900,
  optimizedMonthlyUsd: 177.27,
  totalSavingsUsd: 722.73,
};
const URL_ = "https://www.frugai.shop/report/11111111-1111-4111-8111-111111111111";

describe("share links", () => {
  it("states the modelled saving for a meaningful result", () => {
    expect(shareText(BIG)).toContain("$900.00 to $177.27 a month");
    expect(shareText(BIG)).toContain("$8,672.76 a year");
  });

  it("does not claim a win below $50/month", () => {
    const text = shareText({
      baselineMonthlyUsd: 12,
      optimizedMonthlyUsd: 10,
      totalSavingsUsd: 2,
    });
    expect(text).toContain("little left to cut");
    expect(text).not.toContain("a year");
  });

  it("encodes the report URL for X and LinkedIn", () => {
    const links = shareLinks(URL_, BIG);
    expect(new URL(links.x).searchParams.get("url")).toBe(URL_);
    expect(new URL(links.x).searchParams.get("text")).toBe(shareText(BIG));
    expect(new URL(links.linkedIn).searchParams.get("url")).toBe(URL_);
  });
});
