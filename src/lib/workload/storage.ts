import { z } from "zod";
import { MODELS } from "../pricing/models";
import { PROVIDERS, QUALITY_REQUIREMENTS, TASK_TYPES } from "../types";
import { WORKLOAD_LIMITS } from "../schemas";
import type { WorkloadDraft } from "./form";

export const DRAFT_STORAGE_KEY = "frugai.workload.draft.v1";
export const DRAFT_STORAGE_VERSION = 1;

/** Only the fields needed from the Web Storage API, so tests can mock it. */
export interface DraftStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const DraftLineSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().max(200),
  provider: z.enum(PROVIDERS),
  modelId: z.string().min(1).max(80),
  requestsPerMonth: z.string().max(32),
  avgInputTokens: z.string().max(32),
  avgOutputTokens: z.string().max(32),
  taskType: z.enum(TASK_TYPES),
  quality: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixShare: z.string().max(16),
  batchableShare: z.string().max(16),
});

const DraftSchema = z.object({
  lines: z
    .array(DraftLineSchema)
    .min(WORKLOAD_LIMITS.lines.min)
    .max(WORKLOAD_LIMITS.lines.max),
});

const EnvelopeSchema = z.object({
  version: z.literal(DRAFT_STORAGE_VERSION),
  draft: DraftSchema,
});

/** Safe access to localStorage: unavailable during SSR or when blocked. */
export function getBrowserStorage(): DraftStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function serializeDraft(draft: WorkloadDraft): string {
  return JSON.stringify({ version: DRAFT_STORAGE_VERSION, draft });
}

/**
 * Parse a stored draft, returning null for missing, corrupted, outdated or
 * stale content (unknown model, duplicate line ids). Callers fall back to
 * defaults or a friendly empty state.
 */
export function parseStoredDraft(raw: string | null): WorkloadDraft | null {
  if (raw == null) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = EnvelopeSchema.safeParse(json);
  if (!parsed.success) return null;

  const seenIds = new Set<string>();
  for (const line of parsed.data.draft.lines) {
    if (seenIds.has(line.id)) return null;
    seenIds.add(line.id);
    const model = MODELS.find((m) => m.id === line.modelId);
    // A model that disappeared from the price list means the saved draft is
    // stale; a provider mismatch is treated as stale too.
    if (!model || model.provider !== line.provider) return null;
  }

  return parsed.data.draft;
}

export function loadStoredDraft(
  storage: DraftStorage | null = getBrowserStorage(),
): WorkloadDraft | null {
  if (!storage) return null;
  try {
    return parseStoredDraft(storage.getItem(DRAFT_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveStoredDraft(
  draft: WorkloadDraft,
  storage: DraftStorage | null = getBrowserStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(DRAFT_STORAGE_KEY, serializeDraft(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearStoredDraft(
  storage: DraftStorage | null = getBrowserStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Storage blocked: nothing to clear.
  }
}
