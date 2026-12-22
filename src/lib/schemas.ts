import { z } from "zod";
import { MODELS } from "./pricing/models";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "./types";

export const WORKLOAD_LIMITS = {
  lines: { min: 1, max: 10 },
  label: { minLength: 1, maxLength: 80 },
  requestsPerMonth: { min: 0, max: 10_000_000_000, integer: true },
  avgInputTokens: { min: 0, max: 2_000_000, integer: true },
  avgOutputTokens: { min: 0, max: 500_000, integer: true },
  share: { min: 0, max: 1 },
} as const;

const share = z.number().min(WORKLOAD_LIMITS.share.min).max(WORKLOAD_LIMITS.share.max);

function numericField(limits: { min: number; max: number; integer: boolean }) {
  const base = z.number();
  return (limits.integer ? base.int() : base).min(limits.min).max(limits.max);
}

const workloadLineShape = {
  id: z.string().min(1),
  label: z
    .string()
    .min(WORKLOAD_LIMITS.label.minLength)
    .max(WORKLOAD_LIMITS.label.maxLength),
  modelId: z.string().min(1),
  requestsPerMonth: numericField(WORKLOAD_LIMITS.requestsPerMonth),
  avgInputTokens: numericField(WORKLOAD_LIMITS.avgInputTokens),
  avgOutputTokens: numericField(WORKLOAD_LIMITS.avgOutputTokens),
  taskType: z.enum(TASK_TYPES),
  quality: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixShare: share,
  batchableShare: share,
};

/** Schema for a line the cost engine will accept. */
export const WorkloadLineSchema = z.object(workloadLineShape);

export const WorkloadSchema = z.object({
  lines: z
    .array(WorkloadLineSchema)
    .min(WORKLOAD_LIMITS.lines.min)
    .max(WORKLOAD_LIMITS.lines.max),
});

const KNOWN_MODEL_IDS = new Set(MODELS.map((model) => model.id));

/**
 * Stricter schema for data arriving over the network (share reports and lead
 * capture). Unexpected keys are rejected rather than stripped, every model id
 * must exist in the price list (so a stored report can always be recomputed),
 * and line ids must be unique.
 */
export const StrictWorkloadLineSchema = z.strictObject(workloadLineShape);

export const StrictWorkloadSchema = z
  .strictObject({
    lines: z
      .array(StrictWorkloadLineSchema)
      .min(WORKLOAD_LIMITS.lines.min)
      .max(WORKLOAD_LIMITS.lines.max),
  })
  .superRefine((value, context) => {
    const seen = new Set<string>();
    value.lines.forEach((line, index) => {
      if (seen.has(line.id)) {
        context.addIssue({
          code: "custom",
          path: ["lines", index, "id"],
          message: "Duplicate workload line id.",
        });
      }
      seen.add(line.id);
      if (!KNOWN_MODEL_IDS.has(line.modelId)) {
        context.addIssue({
          code: "custom",
          path: ["lines", index, "modelId"],
          message: "Unknown model id.",
        });
      }
    });
  });

export type StrictWorkload = z.infer<typeof StrictWorkloadSchema>;

export const INTAKE_FIELDS = [
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "quality",
  "repeatedPrefixShare",
  "batchableShare",
] as const;
export type IntakeField = (typeof INTAKE_FIELDS)[number];

/**
 * What we ask the LLM to return. Looser than WorkloadLineSchema: the model may
 * not know every field, so nulls are allowed and `inferred` lists the fields
 * it guessed rather than read from the text. The user reviews before any maths.
 */
export const IntakeLineSchema = z.strictObject({
  // Looser than the final schema: the LLM may return a long label, and
  // postProcessIntake() truncates it to WORKLOAD_LIMITS.label.maxLength.
  // Rejecting the whole answer over a long label would be a needless fallback.
  label: z.string().min(WORKLOAD_LIMITS.label.minLength).max(200),
  modelId: z.string().min(1).nullable(),
  requestsPerMonth: z
    .number()
    .int()
    .min(WORKLOAD_LIMITS.requestsPerMonth.min)
    .nullable(),
  avgInputTokens: z.number().int().min(WORKLOAD_LIMITS.avgInputTokens.min).nullable(),
  avgOutputTokens: z.number().int().min(WORKLOAD_LIMITS.avgOutputTokens.min).nullable(),
  taskType: z.enum(TASK_TYPES).nullable(),
  quality: z.enum(QUALITY_REQUIREMENTS).nullable(),
  repeatedPrefixShare: share.nullable(),
  batchableShare: share.nullable(),
  inferred: z.array(z.enum(INTAKE_FIELDS)),
});

export const IntakeResponseSchema = z.strictObject({
  lines: z
    .array(IntakeLineSchema)
    .min(WORKLOAD_LIMITS.lines.min)
    .max(WORKLOAD_LIMITS.lines.max),
});

export type WorkloadLineInput = z.infer<typeof WorkloadLineSchema>;
export type IntakeLine = z.infer<typeof IntakeLineSchema>;
export type IntakeResponse = z.infer<typeof IntakeResponseSchema>;
