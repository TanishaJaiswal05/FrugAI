import { COMMITTED_DISCOUNT } from "../engine/levers";
import { annualSavingsUsd } from "../workload/report";
import { formatUsd } from "../workload/labels";
import type { LeadKind } from "./schema";

export interface LeadEmailSummary {
  baselineMonthlyUsd: number;
  optimizedMonthlyUsd: number;
  totalSavingsUsd: number;
  lineCount: number;
}

export interface LeadEmailInput {
  kind: LeadKind;
  name?: string;
  company?: string;
  message?: string;
  summary: LeadEmailSummary;
  siteUrl: string;
  /** Public report id; every lead email links to /report/<id>. */
  reportId: string;
}

export interface LeadEmailContent {
  subject: string;
  text: string;
  html: string;
}

/** Escape untrusted text before putting it in an HTML email body. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function reportUrl(siteUrl: string, reportId: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  return `${base}/report/${encodeURIComponent(reportId)}`;
}

function summaryLine(summary: LeadEmailSummary): string {
  return `Modelled bill: ${formatUsd(summary.baselineMonthlyUsd)}/month → ${formatUsd(summary.optimizedMonthlyUsd)}/month (saves ${formatUsd(summary.totalSavingsUsd)}/month, ${formatUsd(annualSavingsUsd(summary.totalSavingsUsd))}/year) across ${summary.lineCount} workload ${summary.lineCount === 1 ? "line" : "lines"}.`;
}

/**
 * Transactional confirmation sent after a lead is stored. Content is built
 * from fixed copy plus escaped user fields; no prices or estimates are
 * invented. `reportId` only ever refers to a public report (no contact data).
 */
export function buildLeadEmail(input: LeadEmailInput): LeadEmailContent {
  const summary = summaryLine(input.summary);
  const link = reportUrl(input.siteUrl, input.reportId);
  const greeting = input.name ? `Hi ${input.name},` : "Hello,";

  if (input.kind === "price_drop") {
    const subject = "Price-drop check saved for your FrugAI workload";
    const linkLead = "Your shared estimate (prices can change)";
    const text = [
      greeting,
      "",
      "You asked FrugAI to save this workload for a price-drop check. We stored your email and workload lines so we can follow up if a cheaper qualifying model or price cut appears.",
      "",
      "Automated alerts are not live yet: this is a one-off confirmation of your saved request.",
      "",
      summary,
      "",
      `${linkLead}: ${link}`,
      "",
      "Price-drop checks use published list prices, not provider quotes. To have your details removed, reply to this email.",
    ].join("\n");
    return {
      subject,
      text,
      html: renderPriceDropHtml(input, greeting, summary, link, linkLead),
    };
  }

  if (input.kind === "save_report") {
    const text = [
      greeting,
      "",
      "Here is the FrugAI report you saved.",
      "",
      summary,
      "",
      `Open the report: ${link}`,
      "",
      SAVE_REPORT_FOOTER,
    ].join("\n");
    return {
      subject: `Your LLM savings report: ${formatUsd(input.summary.totalSavingsUsd)}/month`,
      text,
      html: renderSaveReportHtml(greeting, summary, link),
    };
  }

  const subject = "Your FrugAI estimate and Meterline follow-up";
  const committedPct = Math.round(COMMITTED_DISCOUNT * 100);
  const assumptionNote = `Committed-capacity pricing is a modelled assumption (${committedPct}% off the bill remaining after the other levers), not a provider quote. Meterline will confirm real terms directly.`;
  const linkLead = "shared estimate";
  const text = [
    greeting,
    "",
    `Thanks for asking about Meterline committed capacity${input.company ? ` for ${input.company}` : ""}. We have saved your request so Meterline can follow up at this email address.`,
    "",
    summary,
    "",
    ...(input.message ? [`Your note: ${input.message}`, ""] : []),
    `See the ${linkLead}: ${link}`,
    "",
    assumptionNote,
  ].join("\n");
  return {
    subject,
    text,
    html: renderMeterlineHtml(
      input,
      greeting,
      summary,
      link,
      committedPct,
      linkLead,
    ),
  };
}

const SAVE_REPORT_FOOTER =
  "Numbers are estimates from published list prices, not a provider quote, and are recalculated if prices change. Anyone with the link can see the workload and savings, but not your email. To have your details removed, reply to this email.";

function renderSaveReportHtml(
  greeting: string,
  summary: string,
  link: string,
): string {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f3efe4;color:#162119;font-family:Arial,Helvetica,sans-serif;padding:24px">
    <div style="max-width:560px;margin:0 auto;background:#fffdf6;border:1px solid #d7d1c2;border-radius:16px;padding:24px">
      <p style="margin:0 0 16px;font-size:16px">${escapeHtml(greeting)}</p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6">Here is the FrugAI report you saved.</p>
      <p style="margin:0 0 16px;padding:12px 14px;background:#e3f0e6;border-radius:10px;font-size:15px;line-height:1.6">${escapeHtml(summary)}</p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6"><a href="${escapeHtml(link)}" style="color:#0d4630;font-weight:bold">Open the report</a></p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#44534a">${escapeHtml(SAVE_REPORT_FOOTER)}</p>
    </div>
  </body>
</html>`;
}

function renderPriceDropHtml(
  input: LeadEmailInput,
  greeting: string,
  summary: string,
  link: string,
  linkLead: string,
): string {
  const safeGreeting = escapeHtml(greeting);
  const safeSummary = escapeHtml(summary);
  const safeLink = escapeHtml(link);
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f3efe4;color:#162119;font-family:Arial,Helvetica,sans-serif;padding:24px">
    <div style="max-width:560px;margin:0 auto;background:#fffdf6;border:1px solid #d7d1c2;border-radius:16px;padding:24px">
      <p style="margin:0 0 16px;font-size:16px">${safeGreeting}</p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6">You asked FrugAI to save this workload for a price-drop check. We stored your email and workload lines so we can follow up if a cheaper qualifying model or price cut appears.</p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6"><strong>Automated alerts are not live yet:</strong> this is a one-off confirmation of your saved request.</p>
      <p style="margin:0 0 16px;padding:12px 14px;background:#e3f0e6;border-radius:10px;font-size:15px;line-height:1.6">${safeSummary}</p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6"><a href="${safeLink}" style="color:#0d4630;font-weight:bold">${escapeHtml(linkLead)}</a></p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#44534a">Price-drop checks use published list prices, not provider quotes. To have your details removed, reply to this email.</p>
    </div>
  </body>
</html>`;
}

function renderMeterlineHtml(
  input: LeadEmailInput,
  greeting: string,
  summary: string,
  link: string,
  committedPct: number,
  linkLead: string,
): string {
  const safeGreeting = escapeHtml(greeting);
  const safeSummary = escapeHtml(summary);
  const safeLink = escapeHtml(link);
  const company = input.company ? ` for ${escapeHtml(input.company)}` : "";
  const note = input.message
    ? `<p style="margin:0 0 16px;padding:12px 14px;background:#fff4d9;border-radius:10px;font-size:14px;line-height:1.6"><strong>Your note:</strong> ${escapeHtml(input.message)}</p>`
    : "";
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f3efe4;color:#162119;font-family:Arial,Helvetica,sans-serif;padding:24px">
    <div style="max-width:560px;margin:0 auto;background:#fffdf6;border:1px solid #d7d1c2;border-radius:16px;padding:24px">
      <p style="margin:0 0 16px;font-size:16px">${safeGreeting}</p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6">Thanks for asking about Meterline committed capacity${company}. We have saved your request so Meterline can follow up at this email address.</p>
      <p style="margin:0 0 16px;padding:12px 14px;background:#e3f0e6;border-radius:10px;font-size:15px;line-height:1.6">${safeSummary}</p>
      ${note}
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6"><a href="${safeLink}" style="color:#0d4630;font-weight:bold">Open the ${escapeHtml(linkLead)}</a></p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#44534a">Committed-capacity pricing is a modelled assumption (${committedPct}% off the bill remaining after the other levers), not a provider quote. Meterline will confirm real terms directly.</p>
    </div>
  </body>
</html>`;
}
