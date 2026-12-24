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
    expect(html).not.toContain("below your bar)");
  });
});
