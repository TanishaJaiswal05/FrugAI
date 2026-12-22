import { z } from "zod";
import { isValidReportId } from "../leads/schema";
import { StrictWorkloadSchema } from "../schemas";
import {
  createSupabaseClient,
  readSupabaseConfig,
  type ReportRow,
  type SupabaseStore,
} from "../supabase/client";
import type { WorkloadLine } from "../types";

/**
 * Public projection of a stored report. Deliberately contains ONLY the report
 * id, the workload lines and the creation timestamp — never a lead's email,
 * name, company or message. Contact details live in a separate `leads` table,
 * and `toPublicReport` whitelists fields even if a row carries extras.
 */
export interface PublicReport {
  id: string;
  workload: { lines: WorkloadLine[] };
  createdAt: string;
}

export type PublicReportResult =
  | { status: "ok"; report: PublicReport }
  | { status: "not_found" }
  | { status: "unavailable" };

const PublicReportRowSchema = z.object({
  id: z.string(),
  workload: StrictWorkloadSchema,
  created_at: z.string().min(1),
});

/**
 * Whitelist and validate a raw row from storage. Extra columns such as email
 * or company are dropped; unknown fields inside the workload are rejected by
 * StrictWorkloadSchema.
 */
export function toPublicReport(
  row: ReportRow | Record<string, unknown>,
): PublicReport | null {
  const parsed = PublicReportRowSchema.safeParse(row);
  if (!parsed.success) return null;
  if (!isValidReportId(parsed.data.id)) return null;
  return {
    id: parsed.data.id,
    workload: { lines: parsed.data.workload.lines },
    createdAt: parsed.data.created_at,
  };
}

export interface LoadPublicReportOptions {
  /** Injectable store for tests; omit to resolve from process.env. */
  store?: SupabaseStore | null;
}

/**
 * Load a public report by id. Invalid ids are treated as not found before any
 * network call. Missing Supabase config or a storage error is "unavailable"
 * rather than a crash, so the page can show an honest message.
 */
export async function loadPublicReport(
  id: string,
  options?: LoadPublicReportOptions,
): Promise<PublicReportResult> {
  if (!isValidReportId(id)) return { status: "not_found" };

  let store: SupabaseStore | null;
  if (options && "store" in options) {
    store = options.store ?? null;
  } else {
    const config = readSupabaseConfig();
    store = config ? createSupabaseClient(config) : null;
  }
  if (!store) return { status: "unavailable" };

  try {
    const row = await store.getReport(id);
    if (!row) return { status: "not_found" };
    const report = toPublicReport(row);
    if (!report) return { status: "unavailable" };
    return { status: "ok", report };
  } catch {
    return { status: "unavailable" };
  }
}
