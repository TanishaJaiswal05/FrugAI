import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PublicReportView from "@/components/PublicReportView";
import type { StrictWorkload } from "@/lib/schemas";
import { createDefaultDraft, validateDraft } from "@/lib/workload/form";

const REPORT_ID = "77777777-7777-4777-8777-777777777777";

function defaultWorkload(): StrictWorkload {
  const validation = validateDraft(createDefaultDraft());
  if (!validation.workload) throw new Error("default workload should validate");
  return validation.workload as StrictWorkload;
}

describe("PublicReportView", () => {
  it("shows a quality tier for each option and states the routing trade-off", () => {
    const html = renderToStaticMarkup(
      createElement(PublicReportView, {
        report: {
          id: REPORT_ID,
          workload: { lines: defaultWorkload().lines },
          createdAt: "2026-12-22T10:00:00Z",
        },
      }),
    );

    expect(html).toMatch(/Tier [1-4] · (Frontier|Strong|Capable|Basic)/);
    // The routed model's lower quality must stay visible, not hidden in notes.
    expect(html).toContain("one quality tier below your good-enough bar");
    expect(html).toContain("Meets your bar");
  });

  it("draws a waterfall whose five cuts lead from today's bill to the floor", () => {
    const html = renderToStaticMarkup(
      createElement(PublicReportView, {
        report: {
          id: REPORT_ID,
          workload: { lines: defaultWorkload().lines },
          createdAt: "2026-12-22T10:00:00Z",
        },
      }),
    );

    expect(html).toContain("Monthly bill today $900.00, after $177.27.");
    const cuts = [...html.matchAll(/−\$([\d,.]+)</g)].map((match) =>
      Number(match[1].replaceAll(",", "")),
    );
    expect(cuts.length).toBeGreaterThan(0);
    const total = cuts.reduce((sum, value) => sum + value, 0);
    expect(900 - total).toBeCloseTo(177.27, 2);
  });
});
