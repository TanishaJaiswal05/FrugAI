import { describe, expect, it } from "vitest";
import { MODELS } from "@/lib/pricing/models";
import type { LineOptimization, ModelOption } from "@/lib/engine/optimize";
import type { WorkloadLine } from "@/lib/types";
import { findExample } from "@/lib/workload/examples";
import { validateDraft, createDefaultDraft } from "@/lib/workload/form";
import {
  LEVER_LABELS,
  PROVIDER_LABELS,
  QUALITY_SHORT_LABELS,
  TASK_SHORT_LABELS,
  TIER_LABELS,
  formatCheckedDate,
  formatInteger,
  formatListPrice,
  formatSharePct,
  formatUsd,
  latestCheckedOn,
  tierLabel,
} from "@/lib/workload/labels";
import {
  annualSavingsUsd,
  assumptionLines,
  buildWorkloadReport,
  describeLineReason,
  describeRecommendedChange,
  describeTradeoff,
  joinWithAnd,
  leverChartText,
  savingsBand,
} from "@/lib/workload/report";

function defaultWorkload() {
  const validation = validateDraft(createDefaultDraft());
  if (!validation.workload) throw new Error("default workload should validate");
  return validation.workload;
}

function exampleWorkload(id: string) {
  const example = findExample(id);
  if (!example) throw new Error(`missing example ${id}`);
  const validation = validateDraft(example.draft);
  if (!validation.workload) throw new Error(`example ${id} should validate`);
  return validation.workload;
}

const defaultLine: WorkloadLine = {
  id: "line-1",
  label: "Test",
  modelId: "gpt-6.2-sol",
  requestsPerMonth: 100_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 500,
  taskType: "chat",
  quality: "good_enough",
  repeatedPrefixShare: 0.5,
  batchableShare: 0.2,
};

function option(patch: Partial<ModelOption>): ModelOption {
  return {
    modelId: "alt-model",
    displayName: "Alt Model",
    provider: "anthropic",
    tier: 2,
    meetsQuality: true,
    baselineUsd: 20,
    optimizedUsd: 10,
    isCurrent: false,
    ...patch,
  };
}

describe("formatting and labels", () => {
  it("formats USD, counts, shares, dates and tier labels deterministically", () => {
    expect(formatUsd(1234.5)).toBe("$1,234.50");
    expect(formatUsd(-0.001)).toBe("$0.00");
    expect(formatUsd(Number.NaN)).toBe("$0.00");
    expect(formatInteger(125000)).toBe("125,000");
    expect(formatSharePct(0.7)).toBe("70%");
    expect(formatSharePct(1.8)).toBe("100%");
    expect(formatCheckedDate("2026-12-19")).toBe("19 Dec 2026");
    expect(formatCheckedDate("not-a-date")).toBe("not-a-date");
    expect(tierLabel(1)).toBe("Tier 1 · Frontier");
    expect(tierLabel(null)).toBe("Not rated for this task");
    expect(formatListPrice({ inputPerMTok: 2, outputPerMTok: 10 })).toBe(
      "$2.00 in / $10.00 out per 1M tokens",
    );
    expect(latestCheckedOn(MODELS)).toBe("2026-12-23");
    expect(TIER_LABELS[4]).toBe("Tier 4 · Basic");
    expect(Object.keys(LEVER_LABELS)).toEqual([
      "downgrade",
      "routing",
      "caching",
      "batch",
      "committed",
    ]);
    expect(Object.keys(PROVIDER_LABELS)).toHaveLength(6);
    expect(Object.keys(TASK_SHORT_LABELS)).toHaveLength(6);
    expect(Object.keys(QUALITY_SHORT_LABELS)).toHaveLength(3);
  });

  it("joins lists with an Oxford-free final 'and'", () => {
    expect(joinWithAnd([])).toBe("");
    expect(joinWithAnd(["a"])).toBe("a");
    expect(joinWithAnd(["a", "b"])).toBe("a and b");
    expect(joinWithAnd(["a", "b", "c"])).toBe("a, b and c");
  });
});

describe("workload report", () => {
  it("matches the hand-checked default example and exposes headline figures", () => {
    const report = buildWorkloadReport(defaultWorkload());
    const { optimization } = report;
    expect(optimization.baselineMonthlyUsd).toBeCloseTo(900, 10);
    expect(optimization.optimizedMonthlyUsd).toBeCloseTo(177.2676, 4);
    expect(optimization.totalSavingsUsd).toBeCloseTo(722.7324, 4);
    expect(optimization.showMeterlineCta).toBe(false);
    expect(annualSavingsUsd(optimization.totalSavingsUsd)).toBeCloseTo(8672.7888, 3);

    const sumOfLevers = optimization.levers.reduce((sum, lever) => sum + lever.savingsUsd, 0);
    expect(sumOfLevers).toBeCloseTo(optimization.totalSavingsUsd, 10);
    expect(report.lines).toHaveLength(1);
    expect(savingsBand(optimization.baselineMonthlyUsd, optimization.totalSavingsUsd)).toBe(
      "material",
    );
  });

  it("explains routing by its actual shares and quality trade-off", () => {
    const report = buildWorkloadReport(defaultWorkload());
    const lineReport = report.lines[0];
    expect(lineReport.optimization.selectedModels).toHaveLength(2);
    expect(lineReport.optimization.selectedModels.map((s) => s.modelId)).toContain(
      "claude-haiku-5-5",
    );
    expect(lineReport.recommendedChange).toBe(
      "Route 70% to Claude Haiku 5.5, keep 30% on GPT-6.2 Sol",
    );
    expect(lineReport.reason).toContain("Routing 70% of chat requests to Claude Haiku 5.5");
    expect(lineReport.reason).toContain("one quality tier more permissive than your good-enough bar");
    expect(lineReport.reason.endsWith(".")).toBe(true);
  });

  it("returns up to three ranked options including the current model, all meeting the bar", () => {
    const report = buildWorkloadReport(defaultWorkload());
    const options = report.lines[0].options;
    expect(options).toHaveLength(3);
    expect(options.filter((o) => o.isCurrent)).toHaveLength(1);
    expect(options.every((o) => o.meetsQuality || o.isCurrent)).toBe(true);
    const costs = options.map((o) => o.optimizedUsd);
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
    for (const opt of options) {
      const tradeoff = describeTradeoff(
        opt,
        report.lines[0].line,
        options.find((o) => o.isCurrent),
      );
      expect(tradeoff.length).toBeGreaterThan(20);
      expect(tradeoff.endsWith(".")).toBe(true);
    }
    const current = options.find((o) => o.isCurrent)!;
    expect(describeTradeoff(current, report.lines[0].line, current)).toContain(
      "no migration needed",
    );
  });

  it("uses a full-downgrade sentence when a cheaper qualifying model exists", () => {
    const report = buildWorkloadReport(exampleWorkload("rag-assistant"));
    const summaries = report.lines[1];
    expect(summaries.recommendedChange).toMatch(/^Switch to /);
    expect(summaries.reason).toMatch(/^Switching from Gemini 3\.8 Flash to /);
    expect(summaries.reason).toContain("meeting your cheapest bar");
    const qa = report.lines[0];
    expect(qa.optimization.selectedModels).toHaveLength(2);
    expect(qa.reason).toContain("one quality tier more permissive than your frontier bar");
  });

  it("shows the Meterline CTA for the large support example and stays honest on small bills", () => {
    const support = buildWorkloadReport(exampleWorkload("support-copilot"));
    expect(support.optimization.totalSavingsUsd).toBeGreaterThanOrEqual(1000);
    expect(support.optimization.showMeterlineCta).toBe(true);
    expect(
      savingsBand(
        support.optimization.baselineMonthlyUsd,
        support.optimization.totalSavingsUsd,
      ),
    ).toBe("large");

    const small = buildWorkloadReport(exampleWorkload("small-internal-tool"));
    expect(small.optimization.totalSavingsUsd).toBeGreaterThan(1);
    expect(small.optimization.totalSavingsUsd).toBeLessThan(50);
    expect(small.optimization.showMeterlineCta).toBe(false);
    expect(
      savingsBand(small.optimization.baselineMonthlyUsd, small.optimization.totalSavingsUsd),
    ).toBe("small");
    expect(small.lines[0].reason).toContain("Routing 70%");
    expect(small.lines[0].reason).toContain("one quality tier more permissive than your good-enough bar");

    const lean = buildWorkloadReport(exampleWorkload("lean-classifier"));
    expect(lean.optimization.totalSavingsUsd).toBeLessThan(1);
    expect(lean.optimization.showMeterlineCta).toBe(false);
    expect(
      savingsBand(lean.optimization.baselineMonthlyUsd, lean.optimization.totalSavingsUsd),
    ).toBe("already_efficient");
    expect(lean.lines[0].recommendedChange).toBe(
      "Keep Ministral 3 (3B); use committed capacity",
    );
    expect(lean.lines[0].reason).toContain("applying committed capacity produces the saving");
  });
});

describe("deterministic recommendation templates", () => {
  it("names caching, batch and committed capacity when no model change is recommended", () => {
    const result: LineOptimization = {
      lineId: "line-1",
      label: "Test",
      baselineUsd: 100,
      optimizedUsd: 60,
      savingsUsd: 40,
      selectedModels: [{ modelId: "gpt-6.2-sol", share: 1 }],
      notes: [],
      steps: [
        { lever: "downgrade", costBefore: 100, costAfter: 100, savings: 0, note: "skipped" },
        { lever: "routing", costBefore: 100, costAfter: 100, savings: 0, note: "skipped" },
        { lever: "caching", costBefore: 100, costAfter: 80, savings: 20, note: "applied" },
        { lever: "batch", costBefore: 80, costAfter: 70, savings: 10, note: "applied" },
        { lever: "committed", costBefore: 70, costAfter: 60, savings: 10, note: "applied" },
      ],
    };
    expect(describeRecommendedChange(defaultLine, result)).toBe(
      "Keep GPT-6.2 Sol; use caching, batch and committed capacity",
    );
    const reason = describeLineReason(defaultLine, result);
    expect(reason).toContain("No qualifying model switch clears $0.01/month");
    expect(reason).toContain("keeping GPT-6.2 Sol");
    expect(reason).toContain("caching, batch and committed capacity");
  });

  it("returns a no-spend reason when the line has no monthly cost", () => {
    const zero: LineOptimization = {
      lineId: "line-1",
      label: "Zero",
      baselineUsd: 0,
      optimizedUsd: 0,
      savingsUsd: 0,
      selectedModels: [{ modelId: "gpt-6.2-sol", share: 1 }],
      notes: ["No requests in this line, so baseline and optimised cost are $0."],
      steps: [],
    };
    const reason = describeLineReason(defaultLine, zero);
    expect(reason).toBe(
      "No monthly bill on this line at the volumes entered, so there is nothing to optimize.",
    );
    expect(describeRecommendedChange(defaultLine, zero)).toBe(
      "Keep GPT-6.2 Sol; no material saving found",
    );
  });

  it("describes option trade-offs: quality, provider switch, and cost difference", () => {
    const current = option({
      modelId: "gpt-6.2-sol",
      displayName: "GPT-6.2 Sol",
      provider: "openai",
      tier: 2,
      meetsQuality: true,
      optimizedUsd: 20,
      isCurrent: true,
    });

    const betterSameProvider = describeTradeoff(
      option({
        provider: "openai",
        tier: 1,
        meetsQuality: true,
        optimizedUsd: 10,
      }),
      defaultLine,
      current,
    );
    expect(betterSameProvider).toContain("Tier 1 · Frontier — more quality than your good-enough bar requires");
    expect(betterSameProvider).toContain("stays with OpenAI");
    expect(betterSameProvider).toContain("saves $10.00/month on this line after caching and batch");

    const pricierOtherProvider = describeTradeoff(
      option({
        provider: "google",
        displayName: "Pricier Google Model",
        tier: 2,
        meetsQuality: true,
        optimizedUsd: 30,
      }),
      defaultLine,
      current,
    );
    expect(pricierOtherProvider).toContain("Tier 2 · Strong — meets your good-enough bar");
    expect(pricierOtherProvider).toContain("switches provider to Google (Gemini)");
    expect(pricierOtherProvider).toContain("costs $10.00/month more on this line after caching and batch");

    const sameCost = describeTradeoff(
      option({ provider: "openai", tier: 2, optimizedUsd: 20 }),
      defaultLine,
      current,
    );
    expect(sameCost).toContain("matches your current monthly cost on this line after caching and batch");

    expect(describeTradeoff(current, defaultLine, current)).toBe(
      "Your current model: no migration needed and it meets your good-enough bar at Tier 2 · Strong.",
    );
    const aboveBarCurrent = option({ tier: 1, isCurrent: true });
    expect(describeTradeoff(aboveBarCurrent, defaultLine, aboveBarCurrent)).toContain(
      "above your good-enough bar",
    );
    const belowBarCurrent = option({ tier: 3, isCurrent: true, meetsQuality: false });
    expect(describeTradeoff(belowBarCurrent, defaultLine, belowBarCurrent)).toContain(
      "below your good-enough quality bar",
    );
    const unrated = describeTradeoff(
      option({ tier: null, meetsQuality: false, modelId: "unrated" }),
      defaultLine,
      current,
    );
    expect(unrated).toContain("not tier-rated for chat");
  });
});

describe("lever chart text and assumptions", () => {
  it("lists all five levers with dollar amounts and sums to the total", () => {
    const report = buildWorkloadReport(defaultWorkload());
    const { optimization } = report;
    const text = leverChartText(optimization.levers, optimization.totalSavingsUsd);
    expect(text).toContain("Marginal monthly savings by lever:");
    for (const label of Object.values(LEVER_LABELS)) {
      expect(text).toContain(label);
    }
    expect(text).toContain(`Total monthly savings ${formatUsd(optimization.totalSavingsUsd)}`);
    for (const lever of optimization.levers) {
      expect(text).toContain(formatUsd(lever.savingsUsd));
      expect(text).toContain("% of total");
    }
    expect(
      leverChartText([{ lever: "downgrade", savingsUsd: 0 }], 0),
    ).toContain("Downgrade $0.00 (0.0% of total)");
  });

  it("states the assumptions, thresholds, check date and excluded fees", () => {
    const joined = assumptionLines().join("\n");
    expect(joined).toContain("20% off the bill remaining after the other levers");
    expect(joined).toContain("whenever that remaining bill is positive");
    expect(joined).not.toContain("$100/month");
    expect(joined).toContain("70% of a line's requests");
    expect(joined).toContain("30% stay on the current model");
    expect(joined).toContain("10% of repeated-prefix tokens");
    expect(joined).toContain("90% at the cache-read price");
    expect(joined).toContain("50% for OpenAI, Anthropic, Google and Mistral");
    expect(joined).toContain("wait up to 24 hours");
    expect(joined).toContain("23 Dec 2026");
    expect(joined).toContain("(21 models)");
    expect(joined).toContain("Long-context surcharges");
    expect(joined).toContain("DeepSeek off-peak pricing");
    expect(joined).toContain("no double-counting");
    expect(joined).toContain("$0.01/month");
  });

  it("classifies savings bands at the honesty thresholds", () => {
    expect(savingsBand(0, 0)).toBe("no_spend");
    expect(savingsBand(100, 0)).toBe("already_efficient");
    expect(savingsBand(100, 0.99)).toBe("already_efficient");
    expect(savingsBand(100, 1)).toBe("small");
    expect(savingsBand(100, 49.99)).toBe("small");
    expect(savingsBand(100, 50)).toBe("material");
    expect(savingsBand(5000, 999.99)).toBe("material");
    expect(savingsBand(5000, 1000)).toBe("large");
    expect(annualSavingsUsd(123.45)).toBeCloseTo(1481.4, 10);
  });
});
