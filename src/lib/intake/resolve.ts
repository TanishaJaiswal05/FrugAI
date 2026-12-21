import { MODELS } from "../pricing/models";
import {
  WORKLOAD_LIMITS,
  type IntakeField,
  type IntakeLine,
  type IntakeResponse,
} from "../schemas";

/**
 * Deterministic post-processing for untrusted LLM output.
 *
 * The LLM is allowed to be wrong. Nothing here trusts it:
 * - model names resolve against the price list, or become null;
 * - numbers clamp to the engine's limits;
 * - labels trim and truncate;
 * - `inferred` keeps only fields that still have a value.
 *
 * No prices and no cost maths happen here.
 */

/** Lowercase, drop parentheticals and punctuation, so "GPT 6.2 Sol" ~ "gpt62sol". */
function normalizeModelName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, "");
}

function nameVariants(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const variants = [trimmed];
  if (trimmed.includes("/")) {
    variants.push(trimmed.split("/").pop()?.trim() ?? "");
  }
  return variants.filter(Boolean);
}

/**
 * Map an LLM-supplied model name to a known id.
 *
 * Exact id/display-name matches win. A unique prefix match of at least five
 * characters handles "gpt-6.2" and "Sonnet 5.5". Ambiguous families return
 * null rather than picking a model for the user.
 */
export function resolveModelId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const queries = nameVariants(raw)
    .map(normalizeModelName)
    .filter((query) => query.length >= 3);
  if (queries.length === 0) return null;

  for (const query of queries) {
    const exact = MODELS.find(
      (model) =>
        normalizeModelName(model.id) === query ||
        normalizeModelName(model.displayName) === query,
    );
    if (exact) return exact.id;
  }

  for (const query of queries) {
    if (query.length < 5) continue;
    const matches = MODELS.filter(
      (model) =>
        normalizeModelName(model.id).startsWith(query) ||
        normalizeModelName(model.displayName).startsWith(query),
    );
    if (matches.length === 1) return matches[0].id;
  }

  return null;
}

function clampInteger(value: number | null, max: number): number | null {
  if (value == null) return null;
  return Math.min(max, Math.max(0, Math.round(value)));
}

function clampShare(value: number | null): number | null {
  if (value == null) return null;
  return Math.min(1, Math.max(0, value));
}

function cleanLabel(label: string): string {
  const trimmed = label.trim().slice(0, WORKLOAD_LIMITS.label.maxLength);
  return trimmed || "Untitled workload";
}

function hasValue(line: IntakeLine, field: IntakeField): boolean {
  return line[field] != null;
}

export function postProcessIntake(data: IntakeResponse): IntakeResponse {
  return {
    lines: data.lines.map((line) => {
      const processed: IntakeLine = {
        label: cleanLabel(line.label),
        modelId: resolveModelId(line.modelId),
        requestsPerMonth: clampInteger(
          line.requestsPerMonth,
          WORKLOAD_LIMITS.requestsPerMonth.max,
        ),
        avgInputTokens: clampInteger(
          line.avgInputTokens,
          WORKLOAD_LIMITS.avgInputTokens.max,
        ),
        avgOutputTokens: clampInteger(
          line.avgOutputTokens,
          WORKLOAD_LIMITS.avgOutputTokens.max,
        ),
        taskType: line.taskType,
        quality: line.quality,
        repeatedPrefixShare: clampShare(line.repeatedPrefixShare),
        batchableShare: clampShare(line.batchableShare),
        inferred: [],
      };

      // Deduplicate, and drop fields that ended up null: a null is shown as
      // "needs your input", so an "inferred" badge would be misleading.
      processed.inferred = [...new Set(line.inferred)].filter((field) =>
        hasValue(processed, field),
      );

      return processed;
    }),
  };
}
