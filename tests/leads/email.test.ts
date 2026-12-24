import { describe, expect, it } from "vitest";
import { buildLeadEmail, escapeHtml } from "@/lib/leads/email";

const SUMMARY = {
  baselineMonthlyUsd: 900,
  optimizedMonthlyUsd: 177.27,
  totalSavingsUsd: 722.73,
  lineCount: 1,
};

const SITE = "https://frugai.example";

describe("lead email templates", () => {
  it("escapes HTML metacharacters", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
    );
  });

  it("builds a price-drop confirmation with the summary and report link", () => {
    const reportId = "55555555-5555-4555-8555-555555555555";
    const email = buildLeadEmail({
      kind: "price_drop",
      reportId,
      summary: SUMMARY,
      siteUrl: `${SITE}/`,
    });

    expect(email.subject).toBe(
      "Price-drop check saved for your FrugAI workload",
    );
    expect(email.text).toContain("Hello,");
    expect(email.text).toContain("$900.00/month → $177.27/month");
    expect(email.text).toContain("$722.73/month, $8,672.76/year");
    expect(email.text).toContain("Automated alerts are not live yet");
    expect(email.text).toContain(`${SITE}/report/${reportId}`);
    expect(email.html).toContain(`${SITE}/report/${reportId}`);
    expect(email.html).toContain("Your shared estimate (prices can change)");
    expect(email.html).not.toContain("undefined");
  });

  it("builds a Meterline confirmation with note, company and shared link", () => {
    const email = buildLeadEmail({
      kind: "meterline",
      name: "Sam",
      company: "Acme",
      message: "Interested in Q1",
      reportId: "44444444-4444-4444-8444-444444444444",
      summary: SUMMARY,
      siteUrl: SITE,
    });

    expect(email.subject).toBe(
      "Your FrugAI estimate and Meterline follow-up",
    );
    expect(email.text).toContain("Hi Sam,");
    expect(email.text).toContain("for Acme");
    expect(email.text).toContain("Your note: Interested in Q1");
    expect(email.text).toContain(
      `${SITE}/report/44444444-4444-4444-8444-444444444444`,
    );
    expect(email.html).toContain("20% off");
  });

  it("builds a saved-report email with the savings and report link", () => {
    const reportId = "77777777-7777-4777-8777-777777777777";
    const email = buildLeadEmail({
      kind: "save_report",
      reportId,
      summary: SUMMARY,
      siteUrl: SITE,
    });

    expect(email.subject).toBe("Your LLM savings report: $722.73/month");
    for (const body of [email.text, email.html]) {
      expect(body).toContain(`${SITE}/report/${reportId}`);
      expect(body).toContain("$8,672.76/year");
      expect(body).not.toContain("Meterline");
    }
  });

  it("escapes untrusted fields in the HTML body", () => {
    const email = buildLeadEmail({
      kind: "meterline",
      name: `<script>alert("x")</script>`,
      company: "A & B",
      message: "<img src=x onerror=alert(1)>",
      reportId: "66666666-6666-4666-8666-666666666666",
      summary: SUMMARY,
      siteUrl: SITE,
    });

    expect(email.html).not.toContain("<script>");
    expect(email.html).not.toContain("<img");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).toContain("A &amp; B");
    expect(email.html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });
});
