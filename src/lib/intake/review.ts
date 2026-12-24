import { MODELS } from "../pricing/models";
import type { IntakeField, IntakeResponse } from "../schemas";
import type {
  Provider,
  QualityRequirement,
  TaskType,
} from "../types";
import type { DraftField, LineDraft, WorkloadDraft } from "../workload/form";

/**
 * Mapping between validated intake lines and the editable review screen.
 *
 * Nulls become empty strings on purpose: the review UI highlights them as
 * "needs your input", and confirmation is blocked until the user fills them.
 * No default is silently substituted for a value the model did not know.
 */

/** Fields the review screen can edit. Provider is derived from the model. */
export type ReviewField = Exclude<DraftField, "provider">;

export interface ReviewLine {
  id: string;
  label: string;
  /** "" means the AI did not resolve a known model. */
  modelId: string;
  requestsPerMonth: string;
  avgInputTokens: string;
  avgOutputTokens: string;
  taskType: TaskType | "";
  quality: QualityRequirement | "";
  /** Percent as typed, 0..100. "" means unknown. */
  repeatedPrefixShare: string;
  batchableShare: string;
  inferred: IntakeField[];
  /** Blanks the user filled with FrugAI's starting values, not the AI's. */
  assumed: AssumableField[];
}

export type AssumableField =
  | "avgInputTokens"
  | "avgOutputTokens"
  | "repeatedPrefixShare"
  | "batchableShare";

/**
 * Starting token counts per task type for people who do not know theirs.
 * Judgment calls, not benchmarks (recorded in BUILD_LOG.md "Assumptions").
 */
export const TYPICAL_TOKENS: Record<
  TaskType,
  { input: number; output: number }
> = {
  chat: { input: 2000, output: 500 },
  classification_extraction: { input: 900, output: 120 },
  summarisation: { input: 6000, output: 500 },
  code_generation: { input: 4000, output: 1000 },
  rag_qa: { input: 5000, output: 500 },
  agentic: { input: 10000, output: 1000 },
};

/**
 * Fill only the blank token and share fields, and mark each one "assumed".
 * Unknown shares become 0, so an assumption can never create caching or batch
 * savings. Model, volume, task and quality are left for the user to decide.
 */
export function fillTypicalValues(line: ReviewLine): ReviewLine {
  const next: ReviewLine = { ...line, assumed: [...line.assumed] };
  const fill = (field: AssumableField, value: number) => {
    if (next[field].trim()) return;
    next[field] = String(value);
    next.assumed.push(field);
  };
  if (line.taskType) {
    fill("avgInputTokens", TYPICAL_TOKENS[line.taskType].input);
    fill("avgOutputTokens", TYPICAL_TOKENS[line.taskType].output);
  }
  fill("repeatedPrefixShare", 0);
  fill("batchableShare", 0);
  return next;
}

export const REVIEW_FIELD_LABELS: Record<ReviewField, string> = {
  label: "Line name",
  modelId: "Current model",
  requestsPerMonth: "Requests per month",
  avgInputTokens: "Avg input tokens / request",
  avgOutputTokens: "Avg output tokens / request",
  taskType: "Task type",
  quality: "Quality requirement",
  repeatedPrefixShare: "Repeated prefix share (%)",
  batchableShare: "Batchable requests (%)",
};

export const INFERRED_EXPLANATIONS: Record<IntakeField, string> = {
  modelId: "Matched from how you described your current model. Confirm it is right.",
  requestsPerMonth: "Worked out from the volume in your description.",
  avgInputTokens: "Estimated from how you described the prompts.",
  avgOutputTokens: "Estimated from how you described the replies.",
  taskType: "Chosen from what the job does.",
  quality: "Assumed from the wording of your description.",
  repeatedPrefixShare: "Assumed from the prompt setup you described.",
  batchableShare: "Assumed from whether the job can wait.",
};

/** Stable DOM id, namespaced so it cannot collide with the manual form. */
export function reviewFieldDomId(lineId: string, field: ReviewField): string {
  return `intake-field-${lineId}-${field}`;
}

function numberText(value: number | null): string {
  return value == null ? "" : String(value);
}

function shareText(value: number | null): string {
  if (value == null) return "";
  return String(Math.round(value * 1000) / 10);
}

export function toReviewLines(data: IntakeResponse): ReviewLine[] {
  return data.lines.map((line, index) => ({
    id: `review-${index + 1}`,
    label: line.label,
    modelId: line.modelId ?? "",
    requestsPerMonth: numberText(line.requestsPerMonth),
    avgInputTokens: numberText(line.avgInputTokens),
    avgOutputTokens: numberText(line.avgOutputTokens),
    taskType: line.taskType ?? "",
    quality: line.quality ?? "",
    repeatedPrefixShare: shareText(line.repeatedPrefixShare),
    batchableShare: shareText(line.batchableShare),
    inferred: [...line.inferred],
    assumed: [],
  }));
}

export function providerForReviewLine(line: ReviewLine): Provider {
  const model = MODELS.find((candidate) => candidate.id === line.modelId);
  return model?.provider ?? "openai";
}

/**
 * Fields that still need a decision from the user. Empty numeric strings are
 * unknown, not zero, so they count as missing.
 */
export function missingReviewFields(line: ReviewLine): ReviewField[] {
  const missing: ReviewField[] = [];
  if (!line.label.trim()) missing.push("label");
  if (!line.modelId) missing.push("modelId");
  if (!line.requestsPerMonth.trim()) missing.push("requestsPerMonth");
  if (!line.avgInputTokens.trim()) missing.push("avgInputTokens");
  if (!line.avgOutputTokens.trim()) missing.push("avgOutputTokens");
  if (!line.taskType) missing.push("taskType");
  if (!line.quality) missing.push("quality");
  if (!line.repeatedPrefixShare.trim()) missing.push("repeatedPrefixShare");
  if (!line.batchableShare.trim()) missing.push("batchableShare");
  return missing;
}

/**
 * Convert the review state to a draft the shared validator can check. The
 * caller must block confirmation while missingReviewFields() is non-empty,
 * so the placeholder enum values below are never persisted unseen.
 */
export function reviewToDraft(lines: ReviewLine[]): WorkloadDraft {
  return {
    lines: lines.map(
      (line, index): LineDraft => ({
        id: line.id || `review-${index + 1}`,
        label: line.label.trim(),
        provider: providerForReviewLine(line),
        modelId: line.modelId,
        requestsPerMonth: line.requestsPerMonth.trim(),
        avgInputTokens: line.avgInputTokens.trim(),
        avgOutputTokens: line.avgOutputTokens.trim(),
        repeatedPrefixShare: line.repeatedPrefixShare.trim(),
        batchableShare: line.batchableShare.trim(),
        taskType: line.taskType || "chat",
        quality: line.quality || "good_enough",
      }),
    ),
  };
}
