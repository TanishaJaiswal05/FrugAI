import type { WorkloadOptimization } from "@/lib/engine";
import { allocateCents } from "@/lib/workload/cents";
import { LEVER_LABELS, formatUsd } from "@/lib/workload/labels";
import { leverChartText } from "@/lib/workload/report";

interface Row {
  key: string;
  label: string;
  value: string;
  /** Percent of today's bill. */
  left: number;
  width: number;
  kind: "bill" | "cut";
}

/**
 * Today's bill stepping down to its floor. Each blue cut starts where the last
 * one ended, so the chart itself shows that no saving is counted twice.
 */
export default function BillWaterfall({
  optimization,
}: {
  optimization: WorkloadOptimization;
}) {
  const { baselineMonthlyUsd, optimizedMonthlyUsd, totalSavingsUsd, levers } =
    optimization;
  if (baselineMonthlyUsd <= 0) return null;

  // Display-only cent allocation so the shown cuts add up to the shown total.
  const shownUsd = allocateCents(
    levers.map((lever) => lever.savingsUsd),
    totalSavingsUsd,
  );
  const pct = (usd: number) => (usd / baselineMonthlyUsd) * 100;
  const floor = pct(optimizedMonthlyUsd);

  const cuts = levers.map((lever, index): Row => {
    const savedSoFar = levers
      .slice(0, index + 1)
      .reduce((sum, item) => sum + item.savingsUsd, 0);
    return {
      key: lever.lever,
      label: LEVER_LABELS[lever.lever],
      value: lever.savingsUsd > 0 ? `−${formatUsd(shownUsd[index])}` : "None",
      left: pct(baselineMonthlyUsd - savedSoFar),
      width: pct(lever.savingsUsd),
      kind: "cut",
    };
  });
  const rows: Row[] = [
    {
      key: "today",
      label: "Today",
      value: formatUsd(baselineMonthlyUsd),
      left: 0,
      width: 100,
      kind: "bill",
    },
    ...cuts,
    {
      key: "after",
      label: "After",
      value: formatUsd(optimizedMonthlyUsd),
      left: 0,
      width: floor,
      kind: "bill",
    },
  ];

  const chartText = `Monthly bill today ${formatUsd(baselineMonthlyUsd)}, after ${formatUsd(optimizedMonthlyUsd)}. ${leverChartText(
    levers.map((lever, index) => ({ ...lever, savingsUsd: shownUsd[index] })),
    totalSavingsUsd,
  )}`;

  return (
    <div role="img" aria-label={chartText} className="space-y-3 text-left">
      {rows.map((row, index) => (
        <div
          key={row.key}
          className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[9.5rem_minmax(0,1fr)_6rem]"
        >
          <span
            className={`text-[15px] ${
              row.kind === "bill"
                ? "font-semibold text-ink"
                : row.width > 0
                  ? "text-ink"
                  : "text-ink-soft"
            }`}
          >
            {row.label}
          </span>
          <span
            className={`text-right text-[15px] tabular-nums sm:order-last ${
              row.kind === "bill"
                ? "font-semibold text-ink"
                : row.width > 0
                  ? "text-save-ink"
                  : "text-ink-soft"
            }`}
          >
            {row.value}
          </span>
          <span
            className={`relative col-span-2 h-6 sm:col-span-1 sm:block sm:h-7 ${
              row.width > 0 ? "block" : "hidden"
            }`}
          >
            {/* The floor: one dashed line the whole chart steps down to. */}
            <span
              className="absolute -inset-y-1.5 border-l border-dashed border-line-strong"
              style={{ left: `${floor}%` }}
            />
            {row.width > 0 ? (
              <span
                className={`absolute inset-y-0 min-w-0.5 rounded-[3px] ${
                  row.kind === "bill" ? "bar-grow bg-ink" : "bar-cut bg-save"
                }`}
                style={{
                  left: `${row.left}%`,
                  width: `${row.width}%`,
                  animationDelay: `${index * 90}ms`,
                }}
              />
            ) : null}
          </span>
        </div>
      ))}
    </div>
  );
}
