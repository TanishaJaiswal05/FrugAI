import type {
  ModelPricing,
  Provider,
  QualityTier,
  TaskType,
  WorkloadLine,
} from "../types";
import { MODELS } from "../pricing/models";
import { MODEL_TIERS } from "../pricing/tiers";
import {
  CACHE_WRITE_SHARE,
  COMMITTED_DISCOUNT,
  LEVER_ORDER,
  METERLINE_CTA_SAVINGS_USD,
  MIN_LEVER_SAVINGS_USD,
  QUALITY_MAX_TIER,
  ROUTING_ROUTED_SHARE,
  type Lever,
  type LeverStep,
} from "./levers";
import {
  baselineMonthlyCost,
  batchMonthlyCost,
  cachedMonthlyCost,
} from "./cost";

export interface Workload {
  lines: WorkloadLine[];
}

/** Only the tier number is needed by the engine; MODEL_TIERS carries sources too. */
export type TierLookup = Record<
  string,
  Partial<Record<TaskType, { tier: QualityTier }>>
>;

export interface EngineOptions {
  models?: ModelPricing[];
  tiers?: TierLookup;
  /** Share of routed requests; default ROUTING_ROUTED_SHARE (0.7). */
  routingRoutedShare?: number;
  /** Share of cacheable tokens billed as writes; default CACHE_WRITE_SHARE (0.1). */
  cacheWriteShare?: number;
  /** Default COMMITTED_DISCOUNT (0.2). */
  committedDiscount?: number;
  /** Default METERLINE_CTA_SAVINGS_USD (1000). */
  meterlineCtaThresholdUsd?: number;
  /** Default MIN_LEVER_SAVINGS_USD (0.01). */
  minLeverSavingsUsd?: number;
}

export interface ModelShare {
  modelId: string;
  share: number;
}

export interface LineDraft {
  lineId: string;
  label: string;
  baselineUsd: number;
  /** Four steps: downgrade, routing, caching, batch. Committed is workload-level. */
  steps: LeverStep[];
  selectedModels: ModelShare[];
  notes: string[];
}

export interface LineOptimization {
  lineId: string;
  label: string;
  baselineUsd: number;
  optimizedUsd: number;
  savingsUsd: number;
  /** All five steps in LEVER_ORDER. Marginal savings sum to savingsUsd. */
  steps: LeverStep[];
  selectedModels: ModelShare[];
  notes: string[];
}

export interface LeverTotal {
  lever: Lever;
  savingsUsd: number;
}

export interface WorkloadOptimization {
  baselineMonthlyUsd: number;
  optimizedMonthlyUsd: number;
  totalSavingsUsd: number;
  /** 0..1 */
  savingsPct: number;
  lines: LineOptimization[];
  /** Five totals in LEVER_ORDER; sum equals totalSavingsUsd. */
  levers: LeverTotal[];
  showMeterlineCta: boolean;
  notes: string[];
}

interface ModelCandidate {
  model: ModelPricing;
  cost: number;
  tier: QualityTier;
}

interface PortfolioPortion {
  model: ModelPricing;
  share: number;
}

/**
 * Deterministic optimiser. Lever order is downgrade -> routing -> caching ->
 * batch -> committed. Each step starts from the cost left by the previous one,
 * so savings are marginal and can never be double-counted.
 */
export function optimizeWorkload(
  workload: Workload,
  options: EngineOptions = {},
): WorkloadOptimization {
  const committedDiscount = clamp01(
    options.committedDiscount ?? COMMITTED_DISCOUNT,
  );
  const ctaThreshold =
    options.meterlineCtaThresholdUsd ?? METERLINE_CTA_SAVINGS_USD;

  const drafts = workload.lines.map((line) =>
    optimizeLineThroughBatch(line, options),
  );

  const totalBaseline = sum(drafts.map((draft) => draft.baselineUsd));
  const totalPreCommitted = sum(
    drafts.map((draft) => last(draft.steps).costAfter),
  );
  const committedApplies = committedDiscount > 0 && totalPreCommitted > 0;
  const totalCommittedSavings = committedApplies
    ? totalPreCommitted * committedDiscount
    : 0;

  const lines: LineOptimization[] = drafts.map((draft) => {
    const preCommitted = last(draft.steps).costAfter;
    const allocated =
      totalPreCommitted > 0
        ? totalCommittedSavings * (preCommitted / totalPreCommitted)
        : 0;
    const afterCommitted = preCommitted - allocated;
    const committedStep: LeverStep = {
      lever: "committed",
      costBefore: preCommitted,
      costAfter: afterCommitted,
      savings: allocated,
      note: committedApplies
        ? `Meterline committed capacity: ${percent(committedDiscount)} off the remaining bill.`
        : totalPreCommitted > 0
          ? "No committed-capacity discount applied."
          : "No committed-capacity discount: no remaining monthly bill.",
    };

    return {
      lineId: draft.lineId,
      label: draft.label,
      baselineUsd: draft.baselineUsd,
      optimizedUsd: afterCommitted,
      savingsUsd: draft.baselineUsd - afterCommitted,
      steps: [...draft.steps, committedStep],
      selectedModels: draft.selectedModels,
      notes: draft.notes,
    };
  });

  const totalOptimized = sum(lines.map((line) => line.optimizedUsd));
  const totalSavings = totalBaseline - totalOptimized;
  const savingsPct = totalBaseline > 0 ? totalSavings / totalBaseline : 0;

  const levers: LeverTotal[] = LEVER_ORDER.map((lever) => ({
    lever,
    savingsUsd: sum(
      lines.map(
        (line) =>
          line.steps.find((step) => step.lever === lever)?.savings ?? 0,
      ),
    ),
  }));

  const notes: string[] = [];
  if (totalBaseline <= 0) {
    notes.push("No monthly spend to optimize.");
  } else if (totalSavings < 1) {
    notes.push(
      "Already efficient: modelled savings are under $1/month, too small to act on.",
    );
  } else if (totalSavings < 50) {
    notes.push(`Small savings: about $${totalSavings.toFixed(2)}/month, under $50.`);
  }
  if (totalSavings >= ctaThreshold) {
    notes.push(
      `Savings reach $${ctaThreshold}/month or more; Meterline committed capacity is worth a conversation.`,
    );
  }

  return {
    baselineMonthlyUsd: totalBaseline,
    optimizedMonthlyUsd: totalOptimized,
    totalSavingsUsd: totalSavings,
    savingsPct,
    lines,
    levers,
    showMeterlineCta: totalSavings >= ctaThreshold,
    notes,
  };
}

/**
 * First four levers for one line (everything except the workload-level
 * Meterline committed discount). Normally called through optimizeWorkload().
 */
export function optimizeLineThroughBatch(
  line: WorkloadLine,
  options: EngineOptions = {},
): LineDraft {
  const models = options.models ?? MODELS;
  const tiers = options.tiers ?? MODEL_TIERS;
  const routedShare = clamp01(
    options.routingRoutedShare ?? ROUTING_ROUTED_SHARE,
  );
  const cacheWriteShare = clamp01(
    options.cacheWriteShare ?? CACHE_WRITE_SHARE,
  );
  const minSavings = Math.max(
    0,
    options.minLeverSavingsUsd ?? MIN_LEVER_SAVINGS_USD,
  );

  const current = models.find((model) => model.id === line.modelId);
  if (!current) {
    throw new Error(`Unknown model: ${line.modelId}`);
  }

  const baselineUsd = baselineMonthlyCost(line, current);
  const maxTier = QUALITY_MAX_TIER[line.quality];
  const notes: string[] = [];
  if (line.requestsPerMonth === 0) {
    notes.push("No requests in this line, so baseline and optimised cost are $0.");
  }

  // --- Model selection: full downgrade vs partial routing (take the cheaper) ---
  const downgradeCandidate = cheapestEligible(
    line,
    models,
    tiers,
    maxTier,
    current.id,
  );
  const downgradeCost =
    downgradeCandidate != null &&
    worthIt(baselineUsd - downgradeCandidate.cost, minSavings)
      ? downgradeCandidate.cost
      : null;

  let routingCandidate: ModelCandidate | null = null;
  let routingCost: number | null = null;
  if (maxTier < 4 && routedShare > 0 && routedShare < 1) {
    const relaxedTier = Math.min(4, maxTier + 1) as QualityTier;
    const candidate = cheapestEligible(
      line,
      models,
      tiers,
      relaxedTier,
      current.id,
    );
    if (candidate != null) {
      const blended =
        baselineUsd * (1 - routedShare) + candidate.cost * routedShare;
      if (worthIt(baselineUsd - blended, minSavings)) {
        routingCandidate = candidate;
        routingCost = blended;
      }
    }
  }

  let portfolio: PortfolioPortion[] = [{ model: current, share: 1 }];
  let downgradeApplied = false;
  let routingApplied = false;

  if (
    downgradeCost != null &&
    (routingCost == null || downgradeCost <= routingCost + EPSILON)
  ) {
    portfolio = [{ model: downgradeCandidate!.model, share: 1 }];
    downgradeApplied = true;
  } else if (routingCost != null && routingCandidate != null) {
    portfolio = [
      { model: current, share: 1 - routedShare },
      { model: routingCandidate.model, share: routedShare },
    ];
    routingApplied = true;
  }

  // --- Step 1: downgrade ---
  const afterDowngrade = downgradeApplied
    ? baselineMonthlyCost(line, portfolio[0].model)
    : baselineUsd;
  const downgradeNote = downgradeApplied
    ? `Downgraded ${current.displayName} to ${portfolio[0].model.displayName} (tier ${downgradeCandidate!.tier} meets "${line.quality}").`
    : routingApplied
      ? `Skipped: partial routing to ${routingCandidate!.model.displayName} costs less than a full downgrade.`
      : downgradeCandidate != null
        ? `Skipped: ${downgradeCandidate.model.displayName} would save less than $${minSavings.toFixed(2)}/month or is not cheaper.`
        : `No cheaper model meets the "${line.quality}" quality bar for ${line.taskType}.`;
  const downgradeStep: LeverStep = {
    lever: "downgrade",
    costBefore: baselineUsd,
    costAfter: afterDowngrade,
    savings: baselineUsd - afterDowngrade,
    note: downgradeNote,
  };

  // --- Step 2: routing ---
  const afterRouting = routingApplied
    ? baselineUsd * (1 - routedShare) + routingCandidate!.cost * routedShare
    : afterDowngrade;
  const routingStep: LeverStep = {
    lever: "routing",
    costBefore: afterDowngrade,
    costAfter: afterRouting,
    savings: afterDowngrade - afterRouting,
    note: routingApplied
      ? `Routed ${percent(routedShare)} of requests to ${routingCandidate!.model.displayName} (tier ${routingCandidate!.tier}) and kept ${percent(1 - routedShare)} on ${current.displayName}.`
      : downgradeApplied
        ? "Not needed: a full downgrade is at least as cheap."
        : `No cheaper model within one quality tier, or routing would save less than $${minSavings.toFixed(2)}/month.`,
  };

  // --- Step 3: caching (on the selected portfolio, using its own prices) ---
  const cachingCandidate = portfolioCachedCost(
    line,
    portfolio,
    cacheWriteShare,
  );
  const cachingSavings = afterRouting - cachingCandidate;
  const cachingApplied = worthIt(cachingSavings, minSavings);
  const afterCaching = cachingApplied ? cachingCandidate : afterRouting;
  const cachingStep: LeverStep = {
    lever: "caching",
    costBefore: afterRouting,
    costAfter: afterCaching,
    savings: cachingApplied ? cachingSavings : 0,
    note: cachingApplied
      ? cachingNote(line, portfolio)
      : cachingSkippedNote(
          line,
          portfolio,
          afterRouting,
          minSavings,
        ),
  };

  // --- Step 4: batch (on the post-caching cost, or uncached if caching was skipped) ---
  const batchCandidate = sum(
    portfolio.map((portion) => {
      const base = cachingApplied
        ? cachedMonthlyCost(
            line,
            portion.model,
            portion.share,
            cacheWriteShare,
          )
        : baselineMonthlyCost(line, portion.model) * portion.share;
      return batchMonthlyCost(base, portion.model, line.batchableShare);
    }),
  );
  const batchSavings = afterCaching - batchCandidate;
  const batchApplied = worthIt(batchSavings, minSavings);
  const afterBatch = batchApplied ? batchCandidate : afterCaching;
  const batchStep: LeverStep = {
    lever: "batch",
    costBefore: afterCaching,
    costAfter: afterBatch,
    savings: batchApplied ? batchSavings : 0,
    note: batchApplied
      ? batchNote(line, portfolio)
      : batchSkippedNote(line, portfolio, minSavings),
  };

  return {
    lineId: line.id,
    label: line.label,
    baselineUsd,
    steps: [downgradeStep, routingStep, cachingStep, batchStep],
    selectedModels: portfolio.map((portion) => ({
      modelId: portion.model.id,
      share: portion.share,
    })),
    notes,
  };
}

export interface ModelOption {
  modelId: string;
  displayName: string;
  provider: Provider;
  tier: QualityTier | null;
  meetsQuality: boolean;
  /** List-price monthly cost for this line. */
  baselineUsd: number;
  /**
   * Monthly cost after caching and batch on this model alone, applying the
   * same minimum-saving and skip rules as the main engine (no downgrade,
   * routing or committed discount).
   */
  optimizedUsd: number;
  isCurrent: boolean;
}

export interface RankOptions extends EngineOptions {
  /** How many options to return, including the current model. Default 3. */
  limit?: number;
}

/**
 * Top model options for one line: the cheapest models that meet the line's
 * quality bar, plus the current model so the comparison always has a baseline.
 */
export function rankModelsForLine(
  line: WorkloadLine,
  options: RankOptions = {},
): ModelOption[] {
  const models = options.models ?? MODELS;
  const tiers = options.tiers ?? MODEL_TIERS;
  const limit = Math.max(1, Math.floor(options.limit ?? 3));
  const cacheWriteShare = clamp01(
    options.cacheWriteShare ?? CACHE_WRITE_SHARE,
  );
  const minSavings = Math.max(
    0,
    options.minLeverSavingsUsd ?? MIN_LEVER_SAVINGS_USD,
  );
  const maxTier = QUALITY_MAX_TIER[line.quality];

  const current = models.find((model) => model.id === line.modelId);
  if (!current) {
    throw new Error(`Unknown model: ${line.modelId}`);
  }

  const all = models.map<ModelOption>((model) => {
    const tier = tiers[model.id]?.[line.taskType]?.tier ?? null;
    return {
      modelId: model.id,
      displayName: model.displayName,
      provider: model.provider,
      tier,
      meetsQuality: tier != null && tier <= maxTier,
      baselineUsd: baselineMonthlyCost(line, model),
      optimizedUsd: optimizedSingleModelCost(
        line,
        model,
        cacheWriteShare,
        minSavings,
      ),
      isCurrent: model.id === current.id,
    };
  });

  const currentOption = all.find((option) => option.isCurrent);
  const alternatives = all
    .filter((option) => option.meetsQuality && !option.isCurrent)
    .sort(compareOptions);
  const picked = alternatives.slice(0, currentOption ? limit - 1 : limit);
  if (currentOption) picked.push(currentOption);
  return picked.sort(compareOptions);
}

const EPSILON = 1e-12;

function tierFor(
  tiers: TierLookup,
  modelId: string,
  taskType: TaskType,
): QualityTier | undefined {
  return tiers[modelId]?.[taskType]?.tier;
}

/** Cheapest eligible model for this exact token mix, with deterministic ties. */
function cheapestEligible(
  line: WorkloadLine,
  models: ModelPricing[],
  tiers: TierLookup,
  maxTier: QualityTier,
  excludeModelId: string,
): ModelCandidate | null {
  let best: ModelCandidate | null = null;
  for (const model of models) {
    if (model.id === excludeModelId) continue;
    const tier = tierFor(tiers, model.id, line.taskType);
    if (tier == null || tier > maxTier) continue;
    const cost = baselineMonthlyCost(line, model);
    if (
      best == null ||
      cost < best.cost - EPSILON ||
      (Math.abs(cost - best.cost) <= EPSILON &&
        (tier < best.tier ||
          (tier === best.tier && model.id < best.model.id)))
    ) {
      best = { model, cost, tier };
    }
  }
  return best;
}

/**
 * Cost for a single model with the caching and batch levers applied under the
 * same rules as optimizeLineThroughBatch: each lever only applies when it saves
 * at least minSavings, and when caching is skipped batch works on uncached cost.
 */
function optimizedSingleModelCost(
  line: WorkloadLine,
  model: ModelPricing,
  cacheWriteShare: number,
  minSavings: number,
): number {
  const baseline = baselineMonthlyCost(line, model);
  const cachingCandidate = cachedMonthlyCost(line, model, 1, cacheWriteShare);
  const afterCaching = worthIt(baseline - cachingCandidate, minSavings)
    ? cachingCandidate
    : baseline;

  const batchCandidate = batchMonthlyCost(
    afterCaching,
    model,
    line.batchableShare,
  );
  return worthIt(afterCaching - batchCandidate, minSavings)
    ? batchCandidate
    : afterCaching;
}

function portfolioCachedCost(
  line: WorkloadLine,
  portfolio: PortfolioPortion[],
  cacheWriteShare: number,
): number {
  return sum(
    portfolio.map((portion) =>
      cachedMonthlyCost(line, portion.model, portion.share, cacheWriteShare),
    ),
  );
}

function cachingNote(
  line: WorkloadLine,
  portfolio: PortfolioPortion[],
): string {
  const names = portfolio
    .filter((portion) => portion.model.cacheReadPerMTok != null)
    .map((portion) => portion.model.displayName)
    .join(", ");
  return `Cached ${percent(line.repeatedPrefixShare)} of input tokens on ${names} at provider cache read/write prices.`;
}

function cachingSkippedNote(
  line: WorkloadLine,
  portfolio: PortfolioPortion[],
  afterRouting: number,
  minSavings: number,
): string {
  if (line.repeatedPrefixShare <= 0) {
    return "No repeated prefix in the workload, so caching does not apply.";
  }
  const cacheable = portfolio.filter(
    (portion) => portion.model.cacheReadPerMTok != null,
  );
  if (cacheable.length === 0) {
    return "The selected model has no published cached-input price, so caching savings are $0.";
  }
  if (afterRouting <= 0) {
    return "No monthly cost left to cache.";
  }
  return `Caching is not recommended here: it would save less than $${minSavings.toFixed(2)}/month or would cost more than list input at this request volume.`;
}

function batchSkippedNote(
  line: WorkloadLine,
  portfolio: PortfolioPortion[],
  minSavings: number,
): string {
  if (line.batchableShare <= 0) {
    return "No batchable requests in this line.";
  }
  const discounted = portfolio.filter(
    (portion) => portion.model.batchDiscount != null,
  );
  if (discounted.length === 0) {
    return "The selected model has no stated batch discount, so batch savings are $0.";
  }
  return `Batch is not recommended here: it would save less than $${minSavings.toFixed(2)}/month at this request volume.`;
}

function worthIt(savings: number, minSavings: number): boolean {
  return savings > EPSILON && savings + EPSILON >= minSavings;
}

function batchNote(line: WorkloadLine, portfolio: PortfolioPortion[]): string {
  if (line.batchableShare <= 0) {
    return "No batchable requests in this line.";
  }
  const discounted = portfolio.filter(
    (portion) => portion.model.batchDiscount != null,
  );
  if (discounted.length === 0) {
    return "The selected model has no stated batch discount, so batch savings are $0.";
  }
  const discounts = discounted.map((portion) =>
    percent(portion.model.batchDiscount ?? 0),
  );
  return `Applied the batch discount to ${percent(line.batchableShare)} of requests (${discounts.join(", ")} off list).`;
}

function compareOptions(a: ModelOption, b: ModelOption): number {
  if (a.optimizedUsd !== b.optimizedUsd) {
    return a.optimizedUsd - b.optimizedUsd;
  }
  if (a.baselineUsd !== b.baselineUsd) {
    return a.baselineUsd - b.baselineUsd;
  }
  return a.modelId.localeCompare(b.modelId);
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function last<T>(values: T[]): T {
  return values[values.length - 1];
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function percent(share: number): string {
  return `${Math.round(clamp01(share) * 100)}%`;
}
