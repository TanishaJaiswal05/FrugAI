import type { ReactNode } from "react";
import type { WorkloadOptimization } from "@/lib/engine";
import { formatUsd, formatUsdHeadline } from "@/lib/workload/labels";
import { annualSavingsUsd, savingsBand } from "@/lib/workload/report";

/** One honest sentence: the saving, or that there isn't one worth chasing. */
function headline(optimization: WorkloadOptimization): [string, string] {
  const { baselineMonthlyUsd, optimizedMonthlyUsd, totalSavingsUsd } =
    optimization;
  const annual = formatUsdHeadline(annualSavingsUsd(totalSavingsUsd));
  switch (savingsBand(baselineMonthlyUsd, totalSavingsUsd)) {
    case "no_spend":
      return [
        "There’s no bill to cut yet",
        "Add requests and token counts to price this workload.",
      ];
    case "already_efficient":
      return [
        "You’re already efficient",
        "We found less than $1 a month to save. Stay on your current setup.",
      ];
    case "small":
      return [
        `A small saving: ${formatUsd(totalSavingsUsd)} a month`,
        `That’s ${annual} a year. Worth a quick tweak, not a migration.`,
      ];
    default:
      return [
        `Save ${formatUsdHeadline(totalSavingsUsd)} a month`,
        `From ${formatUsdHeadline(baselineMonthlyUsd)} to ${formatUsdHeadline(optimizedMonthlyUsd)}, ${Math.round(optimization.savingsPct * 100)}% less. That’s ${annual} a year.`,
      ];
  }
}

export default function ReportHeadline({
  optimization,
  children,
}: {
  optimization: WorkloadOptimization;
  /** Actions for this report. */
  children: ReactNode;
}) {
  const [title, detail] = headline(optimization);
  return (
    <div>
      <h1 className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] sm:text-6xl">
        {title}
      </h1>
      <p className="mt-3 text-lg leading-relaxed text-ink-soft">{detail}</p>
      <div className="mt-6 flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
