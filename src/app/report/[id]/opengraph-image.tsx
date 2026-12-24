import { ImageResponse } from "next/og";
import OgCard from "@/components/OgCard";
import { loadPublicReport } from "@/lib/reports/public";
import { formatUsd, formatUsdHeadline } from "@/lib/workload/labels";
import { annualSavingsUsd, buildWorkloadReport } from "@/lib/workload/report";

export const alt = "FrugAI shared LLM savings report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ReportOpengraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await loadPublicReport(id);

  if (result.status !== "ok") {
    return new ImageResponse(
      (
        <OgCard
          title="LLM savings report"
          detail="A shared estimate from published list prices."
          floor={1}
        />
      ),
      { ...size },
    );
  }

  const { optimization } = buildWorkloadReport(result.report.workload);
  const annual = annualSavingsUsd(optimization.totalSavingsUsd);
  const pct = Math.round(optimization.savingsPct * 100);

  return new ImageResponse(
    (
      <OgCard
        title={`${formatUsdHeadline(optimization.baselineMonthlyUsd)} to ${formatUsdHeadline(optimization.optimizedMonthlyUsd)} a month`}
        detail={`Saves ${formatUsd(optimization.totalSavingsUsd)} a month, about ${formatUsd(annual)} a year (${pct}% less).`}
        floor={1 - optimization.savingsPct}
      />
    ),
    { ...size },
  );
}
