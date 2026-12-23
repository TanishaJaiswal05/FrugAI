import { z } from "zod";
import type { LeadKind, MonthlyLlmSpendBand } from "../leads/schema";
import { StrictWorkloadSchema, type StrictWorkload } from "../schemas";

/**
 * Minimal Supabase REST (PostgREST) client. Server-only: uses the service
 * role key, which bypasses Row Level Security. Never import this module from
 * a client component, and never put the key in an error message or log.
 *
 * We deliberately do not add `@supabase/supabase-js`: the app needs three
 * simple queries over HTTP and an injectable client keeps tests network-free.
 */

export interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
}

export type Env = Record<string, string | undefined>;

const DEFAULT_TIMEOUT_MS = 5_000;

function isLocalHttpUrl(raw: string): boolean {
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(raw);
}

/**
 * Read Supabase credentials. Returns null when either value is missing or the
 * URL is not HTTPS (localhost HTTP is allowed for `supabase start`). Callers
 * then report that sharing/lead capture is unavailable instead of throwing.
 */
export function readSupabaseConfig(env: Env = process.env): SupabaseConfig | null {
  const rawUrl = env.SUPABASE_URL?.trim();
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!rawUrl || !serviceRoleKey) return null;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  const isAllowedProtocol =
    parsed.protocol === "https:" ||
    (parsed.protocol === "http:" && isLocalHttpUrl(rawUrl));
  if (!isAllowedProtocol) return null;

  return {
    url: rawUrl.replace(/\/+$/, ""),
    serviceRoleKey,
  };
}

export class SupabaseError extends Error {
  constructor(readonly reason: "http" | "malformed" | "timeout") {
    // Generic on purpose: response bodies could echo submitted data.
    super(`Supabase request failed: ${reason}`);
    this.name = "SupabaseError";
  }
}

export interface LeadInsert {
  kind: LeadKind;
  email: string;
  name?: string;
  company?: string;
  role?: string;
  monthlyLlmSpendBand?: MonthlyLlmSpendBand;
  message?: string;
  workload: StrictWorkload;
  baselineMonthlyUsd: number;
  optimizedMonthlyUsd: number;
  monthlySavingsUsd: number;
  reportId?: string;
}

export interface StoredReport {
  id: string;
  workload: StrictWorkload;
  createdAt: string;
}

/** Raw row shape as returned by PostgREST; public serialization strips extras. */
export interface ReportRow {
  id: string;
  workload: unknown;
  created_at: string;
  [key: string]: unknown;
}

export interface SupabaseStore {
  insertLead(lead: LeadInsert): Promise<void>;
  insertReport(report: { id: string; workload: StrictWorkload }): Promise<void>;
  /** Returns the selected public columns only; null when no row matches. */
  getReport(id: string): Promise<ReportRow | null>;
}

const ReportRowSchema = z.object({
  id: z.string(),
  workload: StrictWorkloadSchema,
  created_at: z.string(),
});

export interface SupabaseClientOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export function createSupabaseClient(
  config: SupabaseConfig,
  options: SupabaseClientOptions = {},
): SupabaseStore {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const endpoint = `${config.url}/rest/v1`;

  const authHeaders = {
    apikey: config.serviceRoleKey,
    Authorization: `Bearer ${config.serviceRoleKey}`,
  };

  async function request(path: string, init: RequestInit): Promise<Response> {
    try {
      const response = await fetchImpl(`${endpoint}${path}`, {
        ...init,
        headers: {
          ...authHeaders,
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(init.headers as Record<string, string> | undefined),
        },
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
      return response;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new SupabaseError("timeout");
      }
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new SupabaseError("timeout");
      }
      throw new SupabaseError("http");
    }
  }

  return {
    async insertLead(lead) {
      const body: Record<string, unknown> = {
        kind: lead.kind,
        email: lead.email,
        workload: lead.workload,
        baseline_monthly_usd: lead.baselineMonthlyUsd,
        optimized_monthly_usd: lead.optimizedMonthlyUsd,
        monthly_savings_usd: lead.monthlySavingsUsd,
      };
      if (lead.name) body.name = lead.name;
      if (lead.company) body.company = lead.company;
      if (lead.role) body.role = lead.role;
      if (lead.monthlyLlmSpendBand) {
        body.monthly_llm_spend_band = lead.monthlyLlmSpendBand;
      }
      if (lead.message) body.message = lead.message;
      if (lead.reportId) body.report_id = lead.reportId;

      const response = await request("/leads", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new SupabaseError("http");
    },

    async insertReport({ id, workload }) {
      const response = await request("/reports", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ id, workload }),
      });
      if (!response.ok) throw new SupabaseError("http");
    },

    async getReport(id) {
      // Select only public columns. Contact fields live in a separate table
      // and are never part of a report row, so a share page cannot leak them.
      const query = new URLSearchParams({
        id: `eq.${id}`,
        select: "id,workload,created_at",
        limit: "1",
      });
      const response = await request(`/reports?${query.toString()}`, {
        method: "GET",
      });
      if (!response.ok) throw new SupabaseError("http");

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new SupabaseError("malformed");
      }
      if (!Array.isArray(payload)) throw new SupabaseError("malformed");
      if (payload.length === 0) return null;
      const parsed = ReportRowSchema.safeParse(payload[0]);
      if (!parsed.success) throw new SupabaseError("malformed");
      return {
        id: parsed.data.id,
        workload: parsed.data.workload,
        created_at: parsed.data.created_at,
      };
    },
  };
}

/** Fetch a stored report and return the public projection. */
export function toStoredReport(row: ReportRow): StoredReport {
  return {
    id: row.id,
    workload: row.workload as StrictWorkload,
    createdAt: row.created_at,
  };
}
