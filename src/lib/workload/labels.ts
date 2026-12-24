import type { Lever } from "../engine/levers";
import type { ModelPricing, Provider, QualityRequirement, QualityTier, TaskType } from "../types";

export const PROVIDER_LABELS: Record<Provider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google (Gemini)",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  "open-weight": "Open-weight (Together AI)",
};

export const TASK_SHORT_LABELS: Record<TaskType, string> = {
  chat: "chat",
  classification_extraction: "classification/extraction",
  summarisation: "summarisation",
  code_generation: "code generation",
  rag_qa: "RAG Q&A",
  agentic: "agentic",
};

export const TASK_OPTION_LABELS: Record<TaskType, string> = {
  chat: "Chat / assistant",
  classification_extraction: "Classification & extraction",
  summarisation: "Summarisation",
  code_generation: "Code generation",
  rag_qa: "RAG & document Q&A",
  agentic: "Agentic / tool use",
};

export const QUALITY_SHORT_LABELS: Record<QualityRequirement, string> = {
  frontier: "frontier",
  good_enough: "good-enough",
  cheapest: "cheapest",
};

export const QUALITY_OPTION_LABELS: Record<QualityRequirement, string> = {
  frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest: "Cheapest that works",
};

export const TIER_LABELS: Record<QualityTier, string> = {
  1: "Tier 1 · Frontier",
  2: "Tier 2 · Strong",
  3: "Tier 3 · Capable",
  4: "Tier 4 · Basic",
};

export const LEVER_LABELS: Record<Lever, string> = {
  downgrade: "Downgrade",
  routing: "Routing",
  caching: "Caching",
  batch: "Batch",
  committed: "Committed capacity",
};

export function tierLabel(tier: QualityTier | null): string {
  return tier == null ? "Not rated for this task" : TIER_LABELS[tier];
}

const USD = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** USD with cents. Kept deterministic and locale-fixed so SSR and client agree. */
export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return "$0.00";
  const normalized = Math.abs(value) < 0.005 ? 0 : value;
  return USD.format(normalized);
}

const USD_WHOLE = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/**
 * Headline money: whole dollars from $100 up, cents below that. Charts and
 * tables keep formatUsd, so exact figures are always on the same page.
 */
export function formatUsdHeadline(value: number): string {
  return Number.isFinite(value) && Math.abs(value) >= 100
    ? USD_WHOLE.format(value)
    : formatUsd(value);
}

const INTEGER = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function formatInteger(value: number): string {
  return INTEGER.format(value);
}

/** Share in 0..1 as a rounded whole percent (e.g. 0.7 -> "70%"). */
export function formatSharePct(share: number): string {
  const clamped = Math.min(1, Math.max(0, share));
  return `${Math.round(clamped * 100)}%`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** ISO date (YYYY-MM-DD) -> "19 Dec 2026" without timezone drift. */
export function formatCheckedDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return iso;
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** Most recent verification date across the models we price. */
export function latestCheckedOn(models: Pick<ModelPricing, "checkedOn">[]): string {
  return models.reduce(
    (latest, model) => (model.checkedOn > latest ? model.checkedOn : latest),
    "",
  );
}

/** Per-token list price line, e.g. "$2.00 in / $10.00 out per 1M tokens". */
export function formatListPrice(model: Pick<ModelPricing, "inputPerMTok" | "outputPerMTok">): string {
  return `${formatUsd(model.inputPerMTok)} in / ${formatUsd(model.outputPerMTok)} out per 1M tokens`;
}
