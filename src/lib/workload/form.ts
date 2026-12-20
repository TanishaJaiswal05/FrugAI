import { MODELS } from "../pricing/models";
import { WORKLOAD_LIMITS, WorkloadSchema } from "../schemas";
import {
  PROVIDERS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type Provider,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from "../types";

export const MIN_LINES = WORKLOAD_LIMITS.lines.min;
export const MAX_LINES = WORKLOAD_LIMITS.lines.max;

const SHARE_PERCENT = {
  min: WORKLOAD_LIMITS.share.min * 100,
  max: WORKLOAD_LIMITS.share.max * 100,
} as const;

/** One editable line: every input is a string so partial typing is preserved. */
export interface LineDraft {
  id: string;
  label: string;
  provider: Provider;
  modelId: string;
  requestsPerMonth: string;
  avgInputTokens: string;
  avgOutputTokens: string;
  /** Percent as typed, 0..100 (converted to a 0..1 share on validation). */
  repeatedPrefixShare: string;
  /** Percent as typed, 0..100 (converted to a 0..1 share on validation). */
  batchableShare: string;
  taskType: TaskType;
  quality: QualityRequirement;
}

export interface WorkloadDraft {
  lines: LineDraft[];
}

export type DraftField =
  | "label"
  | "provider"
  | "modelId"
  | "requestsPerMonth"
  | "avgInputTokens"
  | "avgOutputTokens"
  | "taskType"
  | "quality"
  | "repeatedPrefixShare"
  | "batchableShare";

export type LineFieldErrors = Partial<Record<DraftField, string>>;

export interface DraftValidation {
  ok: boolean;
  /** Present only when ok is true. */
  workload: { lines: WorkloadLine[] } | null;
  /** Keyed by line id. */
  errors: Record<string, LineFieldErrors>;
  /** Workload-level errors such as too few or too many lines. */
  formErrors: string[];
}

export interface FieldRule {
  min: number;
  max: number;
  integer: boolean;
  blank: string;
  notNumber: string;
  range: string;
}

export const NUMERIC_FIELD_RULES: Record<
  "requestsPerMonth" | "avgInputTokens" | "avgOutputTokens" | "repeatedPrefixShare" | "batchableShare",
  FieldRule
> = (() => {
  const whole = (value: number) => Math.round(value).toLocaleString("en-US");
  const requests = WORKLOAD_LIMITS.requestsPerMonth;
  const input = WORKLOAD_LIMITS.avgInputTokens;
  const output = WORKLOAD_LIMITS.avgOutputTokens;
  const shareRange = `Enter a percentage between ${SHARE_PERCENT.min} and ${SHARE_PERCENT.max}.`;
  return {
    requestsPerMonth: {
      min: requests.min,
      max: requests.max,
      integer: requests.integer,
      blank: "Enter monthly requests.",
      notNumber: "Enter a whole number of requests.",
      range: `Enter between ${whole(requests.min)} and ${whole(requests.max)} requests per month.`,
    },
    avgInputTokens: {
      min: input.min,
      max: input.max,
      integer: input.integer,
      blank: "Enter average input tokens per request.",
      notNumber: "Enter a whole number of tokens.",
      range: `Enter between ${whole(input.min)} and ${whole(input.max)} input tokens.`,
    },
    avgOutputTokens: {
      min: output.min,
      max: output.max,
      integer: output.integer,
      blank: "Enter average output tokens per request.",
      notNumber: "Enter a whole number of tokens.",
      range: `Enter between ${whole(output.min)} and ${whole(output.max)} output tokens.`,
    },
    repeatedPrefixShare: {
      min: SHARE_PERCENT.min,
      max: SHARE_PERCENT.max,
      integer: false,
      blank: "Enter the repeated-prefix share, or 0 if none.",
      notNumber: shareRange,
      range: shareRange,
    },
    batchableShare: {
      min: SHARE_PERCENT.min,
      max: SHARE_PERCENT.max,
      integer: false,
      blank: "Enter the batchable share, or 0 if none.",
      notNumber: shareRange,
      range: shareRange,
    },
  };
})();

export type NumericField = keyof typeof NUMERIC_FIELD_RULES;

export const DEFAULT_LINE_ID = "line-1";

/**
 * The first-load workload. It is deliberately a realistic, modestly sized
 * support workload (the same shape as the hand-checked engine example) so a
 * visitor can press "Calculate savings" immediately.
 */
export function createDefaultLine(id = DEFAULT_LINE_ID, ordinal = 0): LineDraft {
  return {
    id,
    label: ordinal === 0 ? "Support assistant" : `Line ${ordinal + 1}`,
    provider: "openai",
    modelId: "gpt-6.2-sol",
    requestsPerMonth: "100000",
    avgInputTokens: "2000",
    avgOutputTokens: "500",
    repeatedPrefixShare: "50",
    batchableShare: "20",
    taskType: "chat",
    quality: "good_enough",
  };
}

export function createDefaultDraft(): WorkloadDraft {
  return { lines: [createDefaultLine()] };
}

/** A new line starts with sane, valid values the user can adjust. */
export function createLineDraft(id: string, ordinal: number): LineDraft {
  return {
    id,
    label: ordinal === 0 ? "New line" : `Line ${ordinal + 1}`,
    provider: "openai",
    modelId: "gpt-6.2-sol",
    requestsPerMonth: "10000",
    avgInputTokens: "1500",
    avgOutputTokens: "400",
    repeatedPrefixShare: "0",
    batchableShare: "0",
    taskType: "chat",
    quality: "good_enough",
  };
}

export function nextLineId(lines: Pick<LineDraft, "id">[]): string {
  let highest = 0;
  for (const line of lines) {
    const match = /^line-(\d+)$/.exec(line.id);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > highest) highest = n;
    }
  }
  return `line-${highest + 1}`;
}

export function modelsForProvider(provider: Provider) {
  return MODELS.filter((model) => model.provider === provider);
}

export function defaultModelForProvider(provider: Provider): string {
  return modelsForProvider(provider)[0]?.id ?? MODELS[0].id;
}

function parseNumeric(raw: string, rule: FieldRule): { value: number; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === "") return { value: Number.NaN, error: rule.blank };
  const pattern = rule.integer ? /^\d+$/ : /^(?:\d+(?:\.\d+)?|\.\d+)$/;
  if (!pattern.test(trimmed)) return { value: Number.NaN, error: rule.notNumber };
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < rule.min || value > rule.max) {
    return { value: Number.NaN, error: rule.range };
  }
  return { value };
}

/**
 * Validate an editable draft against the shared Zod schemas. Numeric text is
 * converted to numbers first (percent fields become 0..1 shares); unparseable
 * fields get a plain-English inline message. The returned Workload is safe to
 * hand to the deterministic engine.
 */
export function validateDraft(draft: WorkloadDraft): DraftValidation {
  const errors: Record<string, LineFieldErrors> = {};
  const formErrors: string[] = [];
  const candidates: WorkloadLine[] = [];

  if (!Array.isArray(draft.lines) || draft.lines.length < MIN_LINES) {
    formErrors.push("Add at least one workload line.");
  } else {
    if (draft.lines.length > MAX_LINES) {
      formErrors.push(`Keep the workload to ${MAX_LINES} lines or fewer.`);
    }
    const seenIds = new Set<string>();
    for (const line of draft.lines) {
      if (!line.id || seenIds.has(line.id)) {
        formErrors.push("Two workload lines share an id. Remove one line and try again.");
        break;
      }
      seenIds.add(line.id);
    }
  }

  const lines = Array.isArray(draft.lines) ? draft.lines : [];

  lines.forEach((line, index) => {
    const key = line.id || `line-${index + 1}`;
    const lineErrors: LineFieldErrors = {};
    const setError = (field: DraftField, message: string) => {
      if (!lineErrors[field]) lineErrors[field] = message;
    };

    const label = typeof line.label === "string" ? line.label.trim() : "";
    if (label.length === 0) {
      setError("label", "Give this line a short name.");
    } else if (label.length > WORKLOAD_LIMITS.label.maxLength) {
      setError(
        "label",
        `Keep the name to ${WORKLOAD_LIMITS.label.maxLength} characters or fewer.`,
      );
    }

    if (!PROVIDERS.includes(line.provider)) {
      setError("provider", "Choose a provider from the list.");
    }

    const model = MODELS.find((m) => m.id === line.modelId);
    if (!model) {
      setError("modelId", "Choose a model from the list.");
    } else if (model.provider !== line.provider) {
      setError("modelId", "Choose a model offered by the selected provider.");
    }

    if (!TASK_TYPES.includes(line.taskType)) {
      setError("taskType", "Choose a task type from the list.");
    }
    if (!QUALITY_REQUIREMENTS.includes(line.quality)) {
      setError("quality", "Choose a quality requirement from the list.");
    }

    const numericFields: NumericField[] = [
      "requestsPerMonth",
      "avgInputTokens",
      "avgOutputTokens",
      "repeatedPrefixShare",
      "batchableShare",
    ];
    const values: Partial<Record<NumericField, number>> = {};
    for (const field of numericFields) {
      const raw = typeof line[field] === "string" ? line[field] : "";
      const parsed = parseNumeric(raw, NUMERIC_FIELD_RULES[field]);
      if (parsed.error) setError(field, parsed.error);
      values[field] = parsed.error ? 0 : parsed.value;
    }

    const candidate: WorkloadLine = {
      id: key,
      label,
      modelId: model ? model.id : MODELS[0].id,
      requestsPerMonth: values.requestsPerMonth ?? 0,
      avgInputTokens: values.avgInputTokens ?? 0,
      avgOutputTokens: values.avgOutputTokens ?? 0,
      taskType: TASK_TYPES.includes(line.taskType) ? line.taskType : TASK_TYPES[0],
      quality: QUALITY_REQUIREMENTS.includes(line.quality) ? line.quality : QUALITY_REQUIREMENTS[0],
      repeatedPrefixShare: (values.repeatedPrefixShare ?? 0) / 100,
      batchableShare: (values.batchableShare ?? 0) / 100,
    };
    candidates.push(candidate);

    if (Object.keys(lineErrors).length > 0) errors[key] = lineErrors;
  });

  // Final guard: the shared Zod schema is authoritative for the engine shape.
  const parsed = WorkloadSchema.safeParse({ lines: candidates });
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const [index, field] = issue.path;
      if (typeof index !== "number") {
        if (formErrors.length === 0 && draft.lines.length === 0) {
          formErrors.push("Add at least one workload line.");
        }
        continue;
      }
      const line = lines[index];
      if (!line) continue;
      const key = line.id || `line-${index + 1}`;
      const fieldName = String(field) as DraftField;
      if (errors[key]?.[fieldName]) continue;
      errors[key] ??= {};
      errors[key][fieldName] = fallbackSchemaMessage(fieldName);
    }
  }

  const lineCount = lines.length;
  if (lineCount < MIN_LINES || lineCount > MAX_LINES) {
    const totalErrors = Object.keys(errors).length;
    if (totalErrors === 0 && formErrors.length === 0) {
      formErrors.push(
        lineCount < MIN_LINES
          ? "Add at least one workload line."
          : `Keep the workload to ${MAX_LINES} lines or fewer.`,
      );
    }
  }

  const ok =
    parsed.success &&
    formErrors.length === 0 &&
    Object.values(errors).every((lineErrors) => Object.keys(lineErrors).length === 0);

  return {
    ok,
    workload: ok && parsed.success ? parsed.data : null,
    errors,
    formErrors,
  };
}

/** First invalid control id in document order, for moving keyboard focus. */
export function firstInvalidFieldId(
  draft: WorkloadDraft,
  errors: Record<string, LineFieldErrors>,
): string | null {
  const fieldOrder: DraftField[] = [
    "label",
    "provider",
    "modelId",
    "requestsPerMonth",
    "avgInputTokens",
    "avgOutputTokens",
    "taskType",
    "quality",
    "repeatedPrefixShare",
    "batchableShare",
  ];
  for (const line of draft.lines) {
    const lineErrors = errors[line.id];
    if (!lineErrors) continue;
    for (const field of fieldOrder) {
      if (lineErrors[field]) return fieldDomId(line.id, field);
    }
  }
  return null;
}

export function fieldDomId(lineId: string, field: DraftField): string {
  return `field-${lineId}-${field}`;
}

export function errorDomId(lineId: string, field: DraftField): string {
  return `error-${lineId}-${field}`;
}

function fallbackSchemaMessage(field: DraftField): string {
  switch (field) {
    case "label":
      return `Give this line a short name (${WORKLOAD_LIMITS.label.maxLength} characters or fewer).`;
    case "provider":
      return "Choose a provider from the list.";
    case "modelId":
      return "Choose a model from the list.";
    case "taskType":
      return "Choose a task type from the list.";
    case "quality":
      return "Choose a quality requirement from the list.";
    case "requestsPerMonth":
      return NUMERIC_FIELD_RULES.requestsPerMonth.range;
    case "avgInputTokens":
      return NUMERIC_FIELD_RULES.avgInputTokens.range;
    case "avgOutputTokens":
      return NUMERIC_FIELD_RULES.avgOutputTokens.range;
    case "repeatedPrefixShare":
      return NUMERIC_FIELD_RULES.repeatedPrefixShare.range;
    case "batchableShare":
      return NUMERIC_FIELD_RULES.batchableShare.range;
  }
}
