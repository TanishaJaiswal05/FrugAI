import {
  METERLINE_CTA_SAVINGS_USD,
  MIN_LEVER_SAVINGS_USD,
  COMMITTED_DISCOUNT,
  COMMITTED_MIN_MONTHLY_USD,
  CACHE_WRITE_SHARE,
  QUALITY_MAX_TIER,
  ROUTING_ROUTED_SHARE,
} from "../engine/levers";
import {
  optimizeWorkload,
  rankModelsForLine,
  type EngineOptions,
  type LineOptimization,
  type ModelOption,
  type TierLookup,
  type WorkloadOptimization,
} from "../engine/optimize";
import { MODELS } from "../pricing/models";
import { MODEL_TIERS } from "../pricing/tiers";
import type { ModelPricing, WorkloadLine } from "../types";
import {
  LEVER_LABELS,
  PROVIDER_LABELS,
  QUALITY_SHORT_LABELS,
  TASK_SHORT_LABELS,
  formatCheckedDate,
  formatSharePct,
  formatUsd,
  latestCheckedOn,
  tierLabel,
} from "./labels";

/** Under this monthly saving the UI is deliberately honest about it. */
export const SMALL_SAVINGS_USD = 50;
/** Under this the engine treats the workload as already efficient. */
export const ALREADY_EFFICIENT_USD = 1;

export type SavingsBand =
  | "no_spend"
  | "already_efficient"
  | "small"
  | "material"
  | "large";

/**
 * Mirrors the engine's honesty thresholds: nothing to save, already efficient
 * (< $1), small (< $50), material, or large enough for the Meterline CTA.
 */
export function savingsBand(
  baselineMonthlyUsd: number,
  totalSavingsUsd: number,
): SavingsBand {
  if (baselineMonthlyUsd <= 0) return "no_spend";
  if (totalSavingsUsd < ALREADY_EFFICIENT_USD) return "already_efficient";
  if (totalSavingsUsd < SMALL_SAVINGS_USD) return "small";
  if (totalSavingsUsd >= METERLINE_CTA_SAVINGS_USD) return "large";
  return "material";
}

export function annualSavingsUsd(monthlySavingsUsd: number): number {
  return monthlySavingsUsd * 12;
}

export function joinWithAnd(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function lowerFirst(label: string): string {
  return label.charAt(0).toLowerCase() + label.slice(1);
}

/**
 * Short imperative describing the model move on a line (deterministic; no
 * AI). Used beside the current -> recommended breakdown.
 */
export function describeRecommendedChange(
  line: WorkloadLine,
  result: LineOptimization,
  models: ModelPricing[] = MODELS,
): string {
  const current = models.find((model) => model.id === line.modelId);
  const currentName = current?.displayName ?? line.modelId;
  const selected = [...result.selectedModels].sort((a, b) => b.share - a.share);

  if (selected.length > 1) {
    const main = selected[0];
    const secondary = selected[1];
    const mainModel = models.find((model) => model.id === main.modelId);
    const secondaryModel = models.find((model) => model.id === secondary.modelId);
    if (mainModel && secondaryModel) {
      return `Route ${formatSharePct(main.share)} to ${mainModel.displayName}, keep ${formatSharePct(secondary.share)} on ${secondaryModel.displayName}`;
    }
  }

  if (selected.length === 1 && selected[0].modelId !== line.modelId) {
    const target = models.find((model) => model.id === selected[0].modelId);
    if (target) return `Switch to ${target.displayName}`;
  }

  if (result.savingsUsd <= MIN_LEVER_SAVINGS_USD / 2) {
    return `Keep ${currentName}; no material saving found`;
  }

  const active = result.steps
    .filter(
      (step) =>
        step.lever !== "downgrade" &&
        step.lever !== "routing" &&
        step.savings > 0,
    )
    .map((step) => lowerFirst(LEVER_LABELS[step.lever]));

  if (active.length > 0) {
    return `Keep ${currentName}; use ${joinWithAnd(active)}`;
  }
  return `Keep ${currentName}`;
}

/**
 * One deterministic sentence explaining why the engine recommends this line's
 * change. It only restates facts already in the engine output.
 */
export function describeLineReason(
  line: WorkloadLine,
  result: LineOptimization,
  models: ModelPricing[] = MODELS,
  tiers: TierLookup = MODEL_TIERS,
): string {
  const current = models.find((model) => model.id === line.modelId);
  const currentName = current?.displayName ?? line.modelId;
  const qualityName = QUALITY_SHORT_LABELS[line.quality];
  const taskName = TASK_SHORT_LABELS[line.taskType];
  const maxTier = QUALITY_MAX_TIER[line.quality];

  if (result.baselineUsd <= 0) {
    return "No monthly bill on this line at the volumes entered, so there is nothing to optimize.";
  }

  const selected = [...result.selectedModels].sort((a, b) => b.share - a.share);

  if (selected.length > 1) {
    const main = selected[0];
    const stay = selected.find((portion) => portion.modelId === line.modelId) ?? selected[selected.length - 1];
    const mainModel = models.find((model) => model.id === main.modelId);
    if (mainModel && main.modelId !== line.modelId) {
      const tier = tiers[main.modelId]?.[line.taskType]?.tier;
      const barPhrase =
        tier != null && tier <= maxTier
          ? `${tierLabel(tier)}, within your ${qualityName} bar`
          : tier != null
            ? `${tierLabel(tier)}, one quality tier more permissive than your ${qualityName} bar`
            : "not separately tier-rated for this task";
      return `Routing ${formatSharePct(main.share)} of ${taskName} requests to ${mainModel.displayName} (${barPhrase}) while keeping ${formatSharePct(stay.share)} on ${currentName} lowers the blended bill.`;
    }
  }

  if (selected.length === 1 && selected[0].modelId !== line.modelId) {
    const target = models.find((model) => model.id === selected[0].modelId);
    if (target) {
      const tier = tiers[target.id]?.[line.taskType]?.tier;
      const tierPhrase = tier != null ? `${tierLabel(tier)}, ` : "";
      return `Switching from ${currentName} to ${target.displayName} (${tierPhrase}meeting your ${qualityName} bar) lowers the list-price cost for ${taskName}.`;
    }
  }

  const activeLevers = result.steps
    .filter((step) => step.savings > 0)
    .map((step) => lowerFirst(LEVER_LABELS[step.lever]));

  if (activeLevers.length > 0) {
    return `No qualifying model switch clears $${MIN_LEVER_SAVINGS_USD.toFixed(2)}/month here, so keeping ${currentName} and applying ${joinWithAnd(activeLevers)} produces the saving.`;
  }
  return `Keeping ${currentName}: no cheaper qualifying model or lever clears $${MIN_LEVER_SAVINGS_USD.toFixed(2)}/month at these volumes.`;
}

/**
 * One-sentence trade-off for a model option in the top-3 table. "Price" and
 * "cost" here mean the option's modelled monthly cost for this line after
 * caching and batch on that model (no routing or committed discount).
 */
export function describeTradeoff(
  option: ModelOption,
  line: WorkloadLine,
  current: ModelOption | undefined,
): string {
  const qualityName = QUALITY_SHORT_LABELS[line.quality];
  const taskName = TASK_SHORT_LABELS[line.taskType];
  const maxTier = QUALITY_MAX_TIER[line.quality];
  const providerName = PROVIDER_LABELS[option.provider];

  if (option.isCurrent) {
    if (!option.meetsQuality || option.tier == null) {
      return `Your current model: rated ${tierLabel(option.tier)} for ${taskName}, below your ${qualityName} quality bar.`;
    }
    if (option.tier < maxTier) {
      return `Your current model: no migration needed, but it is above your ${qualityName} bar at ${tierLabel(option.tier)}.`;
    }
    return `Your current model: no migration needed and it meets your ${qualityName} bar at ${tierLabel(option.tier)}.`;
  }

  if (option.tier == null) {
    return `${option.displayName} is not tier-rated for ${taskName}, so it cannot be confirmed against your ${qualityName} bar.`;
  }

  const qualityPhrase =
    option.tier < maxTier
      ? `${tierLabel(option.tier)} — more quality than your ${qualityName} bar requires`
      : `${tierLabel(option.tier)} — meets your ${qualityName} bar`;
  const migrationPhrase =
    current == null
      ? `from ${providerName}`
      : option.provider === current.provider
        ? `stays with ${providerName}`
        : `switches provider to ${providerName}`;

  if (current == null) {
    return `${qualityPhrase}; ${migrationPhrase}; costs ${formatUsd(option.optimizedUsd)}/month on this line after caching and batch.`;
  }

  const difference = current.optimizedUsd - option.optimizedUsd;
  const costPhrase =
    difference > 0.005
      ? `saves ${formatUsd(difference)}/month on this line after caching and batch`
      : difference < -0.005
        ? `costs ${formatUsd(-difference)}/month more on this line after caching and batch`
        : "matches your current monthly cost on this line after caching and batch";

  return `${qualityPhrase}; ${migrationPhrase}; ${costPhrase}.`;
}

/**
 * Full text alternative for the five-lever bar chart. Each figure is that
 * lever's marginal saving; together they sum to the total monthly saving.
 */
export function leverChartText(
  levers: Array<{ lever: keyof typeof LEVER_LABELS; savingsUsd: number }>,
  totalSavingsUsd: number,
): string {
  if (levers.length === 0) {
    return `Marginal monthly savings by lever: none. Total monthly savings ${formatUsd(totalSavingsUsd)}.`;
  }
  const parts = levers.map((entry) => {
    const share =
      totalSavingsUsd > 0
        ? Math.round((entry.savingsUsd / totalSavingsUsd) * 1000) / 10
        : 0;
    return `${LEVER_LABELS[entry.lever]} ${formatUsd(entry.savingsUsd)} (${share.toFixed(1)}% of total)`;
  });
  return `Marginal monthly savings by lever: ${parts.join("; ")}. Total monthly savings ${formatUsd(totalSavingsUsd)}.`;
}

/**
 * Assumptions shown with every result. Derived from the engine constants so
 * the page cannot silently drift from the maths.
 */
export function assumptionLines(models: ModelPricing[] = MODELS): string[] {
  const checked = latestCheckedOn(models);
  const committedPct = Math.round(COMMITTED_DISCOUNT * 100);
  const committedMin = COMMITTED_MIN_MONTHLY_USD;
  const routedPct = Math.round(ROUTING_ROUTED_SHARE * 100);
  const keptPct = 100 - routedPct;
  const writePct = Math.round(CACHE_WRITE_SHARE * 100);
  const readPct = 100 - writePct;
  return [
    `Committed capacity (the Meterline assumption): ${committedPct}% off the bill remaining after the other levers, modelled only when that remaining bill is at least $${committedMin}/month.`,
    `Routing: ${routedPct}% of a line's requests go to a cheaper model up to one quality tier more permissive than the chosen bar, and ${keptPct}% stay on the current model; used only when the blend beats both no change and a full downgrade.`,
    `Caching: ${writePct}% of repeated-prefix tokens are billed at the cache-write price and ${readPct}% at the cache-read price; below 10 requests/month at least one write per request is assumed, and models without a published cache price get no caching saving.`,
    "Batch: the batchable share (requests that can wait up to 24 hours) is discounted at the selected model's published batch rate — 50% for OpenAI, Anthropic, Google and Mistral; none is modelled for DeepSeek or Together AI because none is stated as a rate.",
    "Prices are USD list prices per 1M tokens, standard synchronous tier, global endpoint, standard context length. Long-context surcharges, priority/regional uplifts, promotional credits, DeepSeek off-peak pricing and cache storage fees are excluded.",
    `Prices last checked ${formatCheckedDate(checked)} against official provider pages (${models.length} models); quality tiers use Artificial Analysis with documented task-specific judgement calls (sources in PRICING_SOURCES.md and MODEL_TIERS.md).`,
    `Levers run in order downgrade → routing → caching → batch → committed capacity. Each chart bar is the marginal saving at its step, so the five add up to the total with no double-counting; any single lever below $${MIN_LEVER_SAVINGS_USD.toFixed(2)}/month is skipped.`,
  ];
}

export interface LineReport {
  line: WorkloadLine;
  currentModel: ModelPricing;
  optimization: LineOptimization;
  /** Top options (up to 3), cheapest qualifying first plus the current model. */
  options: ModelOption[];
  recommendedChange: string;
  reason: string;
}

export interface WorkloadReport {
  optimization: WorkloadOptimization;
  lines: LineReport[];
}

/** Everything the results page renders, computed deterministically. */
export function buildWorkloadReport(
  workload: { lines: WorkloadLine[] },
  options: EngineOptions = {},
): WorkloadReport {
  const models = options.models ?? MODELS;
  const tiers: TierLookup = options.tiers ?? MODEL_TIERS;
  const optimization = optimizeWorkload(workload, options);

  const lines = workload.lines.map((line, index) => {
    const currentModel = models.find((model) => model.id === line.modelId);
    if (!currentModel) throw new Error(`Unknown model: ${line.modelId}`);
    const lineOptimization = optimization.lines[index];
    if (!lineOptimization) throw new Error(`Missing optimization for line: ${line.id}`);
    return {
      line,
      currentModel,
      optimization: lineOptimization,
      options: rankModelsForLine(line, { ...options, limit: 3 }),
      recommendedChange: describeRecommendedChange(line, lineOptimization, models),
      reason: describeLineReason(line, lineOptimization, models, tiers),
    };
  });

  return { optimization, lines };
}
