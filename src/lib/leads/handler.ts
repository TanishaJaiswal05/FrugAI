import type { EmailClient } from "../email/resend";
import { LIMITS } from "../guards/limits";
import { checkRateLimit, rateLimitKey } from "../guards/rateLimit";
import type { RedisClient } from "../guards/redis";
import { getClientIp, readJsonBody } from "../http/request";
import type { SupabaseStore } from "../supabase/client";
import { buildWorkloadReport } from "../workload/report";
import { buildLeadEmail } from "./email";
import {
  LeadRequestSchema,
  ReportRequestSchema,
  isValidReportId,
} from "./schema";

/**
 * POST /api/leads and POST /api/reports handlers, injectable for tests.
 *
 * Both endpoints:
 *   1. cap the read body at 16 KiB and parse JSON
 *   2. apply a per-IP rate limit in Upstash Redis (fail closed)
 *   3. validate strictly with Zod
 *   4. write to Supabase with the service role key (fail closed)
 *
 * Leads additionally send a best-effort Resend confirmation email AFTER the
 * row is stored. A failed email never turns a saved lead into an error.
 */

const RATE_WINDOW_SECONDS = 60 * 60;
const MAX_BODY_BYTES = 16_384;

const REPORTS_SCOPE = "report";
const LEADS_SCOPE = "lead";

const MESSAGES = {
  invalidJson: "That request could not be read. Check the form and try again.",
  invalidLead: "Check your email and the workload, then try again.",
  invalidReport:
    "That workload could not be shared. Recalculate it and try again.",
  tooLarge: "That request is too large. Try again with fewer workload lines.",
  rateLimited: "You've reached the limit for this hour. Please try again later.",
  unavailable:
    "This isn't available right now. Please try again in a moment.",
  saveFailed: "We couldn't save that just now. Please try again in a moment.",
  shareUnavailable:
    "Share links aren't available right now. Please try again in a moment.",
  shareSaveFailed:
    "We couldn't create the share link just now. Please try again in a moment.",
} as const;

function failure(status: number, message: string): Response {
  return Response.json({ ok: false, message }, { status });
}

async function checkBodyAndLimit(
  request: Request,
  deps: { redis: RedisClient | null },
  scope: "lead" | "report",
):
  Promise<
    | { ok: true; payload: unknown }
    | { ok: false; response: Response }
  > {
  const body = await readJsonBody(request, MAX_BODY_BYTES);
  if (!body.ok) {
    if (body.reason === "too_large") {
      return { ok: false, response: failure(413, MESSAGES.tooLarge) };
    }
    return { ok: false, response: failure(400, MESSAGES.invalidJson) };
  }

  if (!deps.redis) {
    return {
      ok: false,
      response: failure(
        503,
        scope === "report" ? MESSAGES.shareUnavailable : MESSAGES.unavailable,
      ),
    };
  }

  let rate;
  try {
    rate = await checkRateLimit(deps.redis, {
      key: rateLimitKey(scope, getClientIp(request)),
      limit:
        scope === "report"
          ? LIMITS.reportPerIpPerHour
          : LIMITS.leadPerIpPerHour,
      windowSeconds: RATE_WINDOW_SECONDS,
    });
  } catch {
    return {
      ok: false,
      response: failure(
        503,
        scope === "report" ? MESSAGES.shareUnavailable : MESSAGES.unavailable,
      ),
    };
  }
  if (!rate.allowed) {
    return { ok: false, response: failure(429, MESSAGES.rateLimited) };
  }

  return { ok: true, payload: body.payload };
}

export interface LeadDeps {
  redis: RedisClient | null;
  store: SupabaseStore | null;
  email: EmailClient | null;
  siteUrl?: string;
  newId?: () => string;
}

export function createLeadHandler(deps: LeadDeps) {
  return async function handleLead(request: Request): Promise<Response> {
    const checked = await checkBodyAndLimit(request, deps, LEADS_SCOPE);
    if (!checked.ok) return checked.response;

    const parsed = LeadRequestSchema.safeParse(checked.payload);
    if (!parsed.success) return failure(400, MESSAGES.invalidLead);

    if (!deps.store) return failure(503, MESSAGES.unavailable);

    const lead = parsed.data;
    // Never trust client-supplied savings numbers: recompute deterministically
    // from the validated workload with the same engine the results page uses.
    const report = buildWorkloadReport({ lines: lead.workload.lines });
    const summary = {
      baselineMonthlyUsd: report.optimization.baselineMonthlyUsd,
      optimizedMonthlyUsd: report.optimization.optimizedMonthlyUsd,
      totalSavingsUsd: report.optimization.totalSavingsUsd,
      lineCount: lead.workload.lines.length,
    };

    // Every confirmation email links to /report/<id>. If the client already
    // created a share link, reuse that id; otherwise create the public report
    // before saving the lead so the link always resolves and the foreign key
    // exists.
    let reportId = lead.reportId;
    if (!reportId) {
      const candidate = deps.newId?.() ?? globalThis.crypto.randomUUID();
      if (!isValidReportId(candidate)) {
        return failure(503, MESSAGES.saveFailed);
      }
      try {
        await deps.store.insertReport({
          id: candidate,
          workload: lead.workload,
        });
      } catch {
        return failure(503, MESSAGES.saveFailed);
      }
      reportId = candidate;
    }

    try {
      await deps.store.insertLead({
        kind: lead.kind,
        email: lead.email,
        name: lead.name,
        company: lead.company,
        role: lead.role,
        monthlyLlmSpendBand: lead.monthlyLlmSpendBand,
        message: lead.message,
        workload: lead.workload,
        baselineMonthlyUsd: summary.baselineMonthlyUsd,
        optimizedMonthlyUsd: summary.optimizedMonthlyUsd,
        monthlySavingsUsd: summary.totalSavingsUsd,
        reportId,
      });
    } catch {
      return failure(503, MESSAGES.saveFailed);
    }

    let emailSent = false;
    if (deps.email) {
      try {
        const content = buildLeadEmail({
          kind: lead.kind,
          name: lead.name,
          company: lead.company,
          message: lead.message,
          summary,
          siteUrl: deps.siteUrl ?? "http://localhost:3000",
          reportId,
        });
        await deps.email.send({
          to: lead.email,
          subject: content.subject,
          text: content.text,
          html: content.html,
        });
        emailSent = true;
      } catch {
        // Lead is already persisted; report the email outcome honestly.
        emailSent = false;
      }
    }

    return Response.json({ ok: true, emailSent }, { status: 201 });
  };
}

export interface ReportDeps {
  redis: RedisClient | null;
  store: SupabaseStore | null;
  newId?: () => string;
}

export function createReportHandler(deps: ReportDeps) {
  return async function handleReport(request: Request): Promise<Response> {
    const checked = await checkBodyAndLimit(request, deps, REPORTS_SCOPE);
    if (!checked.ok) return checked.response;

    const parsed = ReportRequestSchema.safeParse(checked.payload);
    if (!parsed.success) return failure(400, MESSAGES.invalidReport);

    if (!deps.store) return failure(503, MESSAGES.shareUnavailable);

    const id = deps.newId?.() ?? globalThis.crypto.randomUUID();
    if (!isValidReportId(id)) {
      return failure(503, MESSAGES.shareSaveFailed);
    }

    try {
      await deps.store.insertReport({ id, workload: parsed.data.workload });
    } catch {
      return failure(503, MESSAGES.shareSaveFailed);
    }

    return Response.json(
      { ok: true, id, path: `/report/${id}` },
      { status: 201 },
    );
  };
}
