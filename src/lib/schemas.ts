import { z } from "zod";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "./types";

const share = z.number().min(0).max(1);

/** Strict schema for a line the cost engine will accept. */
export const WorkloadLineSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(80),
  modelId: z.string().min(1),
  requestsPerMonth: z.number().int().min(0).max(10_000_000_000),
  avgInputTokens: z.number().int().min(0).max(2_000_000),
  avgOutputTokens: z.number().int().min(0).max(500_000),
  taskType: z.enum(TASK_TYPES),
  quality: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixShare: share,
  batchableShare: share,
});

export const WorkloadSchema = z.object({
  lines: z.array(WorkloadLineSchema).min(1).max(10),
});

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
export const IntakeLineSchema = z.object({
  label: z.string().min(1).max(80),
  modelId: z.string().min(1).nullable(),
  requestsPerMonth: z.number().int().min(0).nullable(),
  avgInputTokens: z.number().int().min(0).nullable(),
  avgOutputTokens: z.number().int().min(0).nullable(),
  taskType: z.enum(TASK_TYPES).nullable(),
  quality: z.enum(QUALITY_REQUIREMENTS).nullable(),
  repeatedPrefixShare: share.nullable(),
  batchableShare: share.nullable(),
  inferred: z.array(z.enum(INTAKE_FIELDS)),
});

export const IntakeResponseSchema = z.object({
  lines: z.array(IntakeLineSchema).min(1).max(10),
});

export type WorkloadLineInput = z.infer<typeof WorkloadLineSchema>;
export type IntakeLine = z.infer<typeof IntakeLineSchema>;
export type IntakeResponse = z.infer<typeof IntakeResponseSchema>;
