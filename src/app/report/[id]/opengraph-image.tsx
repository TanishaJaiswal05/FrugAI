import { ImageResponse } from "next/og";
import { loadPublicReport } from "@/lib/reports/public";
import { formatUsd } from "@/lib/workload/labels";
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
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#07261c",
            padding: "64px 72px",
            color: "#fffdf6",
          }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            <div
              style={{
                width: 64,
                height: 64,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 16,
                backgroundColor: "#0c3b2c",
                color: "#d9f27a",
                fontSize: 34,
                fontWeight: 800,
                boxShadow: "5px 5px 0 #d9f27a",
                marginRight: 22,
              }}
            >
              F
            </div>
            <div style={{ fontSize: 38, fontWeight: 700 }}>FrugAI</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                fontSize: 26,
                fontWeight: 700,
                letterSpacing: 2,
                textTransform: "uppercase",
                color: "#d9f27a",
              }}
            >
              Shared estimate
            </div>
            <div
              style={{
                fontSize: 78,
                fontWeight: 800,
                lineHeight: 1.08,
                letterSpacing: -2,
                marginTop: 16,
              }}
            >
              LLM savings report
            </div>
            <div
              style={{
                fontSize: 28,
                lineHeight: 1.45,
                color: "#d3e0d7",
                marginTop: 22,
              }}
            >
              Sourced list prices, five marginal levers, no AI in the maths.
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 21, color: "#d3e0d7" }}>
            frugai · free LLM cost estimator
          </div>
        </div>
      ),
      { ...size },
    );
  }

  const { optimization, lines } = buildWorkloadReport(result.report.workload);
  const annual = annualSavingsUsd(optimization.totalSavingsUsd);
  const pct = Math.round(optimization.savingsPct * 100);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#07261c",
          padding: "58px 68px",
          color: "#fffdf6",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            <div
              style={{
                width: 58,
                height: 58,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 14,
                backgroundColor: "#0c3b2c",
                color: "#d9f27a",
                fontSize: 30,
                fontWeight: 800,
                boxShadow: "5px 5px 0 #d9f27a",
                marginRight: 20,
              }}
            >
              F
            </div>
            <div style={{ fontSize: 34, fontWeight: 700 }}>FrugAI</div>
          </div>
          <div
            style={{
              display: "flex",
              borderRadius: 999,
              backgroundColor: "#d9f27a",
              color: "#07261c",
              padding: "10px 20px",
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            Shared estimate · {lines.length} workload{" "}
            {lines.length === 1 ? "line" : "lines"}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
          <div
            style={{
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: 2,
              textTransform: "uppercase",
              color: "#d9f27a",
            }}
          >
            Monthly bill, re-priced
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              flexWrap: "wrap",
              marginTop: 14,
            }}
          >
            <div
              style={{
                fontSize: 68,
                fontWeight: 800,
                letterSpacing: -2,
                color: "#d3e0d7",
              }}
            >
              {formatUsd(optimization.baselineMonthlyUsd)}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 50,
                color: "#d9f27a",
                marginLeft: 20,
                marginRight: 20,
              }}
            >
              →
            </div>
            <div
              style={{
                fontSize: 82,
                fontWeight: 800,
                letterSpacing: -2.5,
                color: "#d9f27a",
              }}
            >
              {formatUsd(optimization.optimizedMonthlyUsd)}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 28,
                color: "#d3e0d7",
                marginLeft: 12,
              }}
            >
              /mo
            </div>
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 22,
              fontSize: 30,
              color: "#fffdf6",
            }}
          >
            Save {formatUsd(optimization.totalSavingsUsd)}/mo — about{" "}
            {formatUsd(annual)}/year ({pct}% lower).
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            borderTop: "1px solid rgba(211, 224, 215, 0.25)",
            paddingTop: 22,
            fontSize: 20,
            color: "#d3e0d7",
          }}
        >
          <div style={{ display: "flex" }}>
            Five marginal levers · no double-counting · sourced list prices
          </div>
          <div style={{ display: "flex", color: "#d9f27a", fontWeight: 700 }}>
            FrugAI
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
