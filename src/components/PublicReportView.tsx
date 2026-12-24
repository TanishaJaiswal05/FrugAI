import Link from "next/link";
import {
  Assumptions,
  LeverChart,
  LineBreakdown,
  SavingsHeadline,
} from "@/components/ReportSections";
import ShareButtons from "@/components/ShareButtons";
import type { PublicReport } from "@/lib/reports/public";
import { readSiteUrl } from "@/lib/site";
import { formatCheckedDate, formatUsd } from "@/lib/workload/labels";
import { buildWorkloadReport, savingsBand } from "@/lib/workload/report";

/**
 * Read-only public report rendered on the server from the stored workload.
 * It recomputes the deterministic engine in the same way as /results, so the
 * numbers always match the shared inputs and no private lead data is needed.
 */
export default function PublicReportView({ report }: { report: PublicReport }) {
  const { optimization, lines } = buildWorkloadReport(report.workload);
  const band = savingsBand(
    optimization.baselineMonthlyUsd,
    optimization.totalSavingsUsd,
  );
  const createdDate = formatCheckedDate(report.createdAt.slice(0, 10));

  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-soft">
        Shared LLM savings report · {createdDate}
      </p>

      <SavingsHeadline optimization={optimization}>
        <Link
          href="/#workload"
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-lime px-6 py-3 text-base font-bold text-forest-deep transition-colors hover:bg-white"
        >
          Price my own workload
        </Link>
      </SavingsHeadline>

      {band === "small" ? (
        <p className="rounded-2xl bg-amber-bg px-5 py-4 text-ink">
          Real but small: {formatUsd(optimization.totalSavingsUsd)}/month. Worth
          a quick tweak, not a migration.
        </p>
      ) : null}

      <LeverChart optimization={optimization} />
      <LineBreakdown lines={lines} />

      <section
        aria-labelledby="public-next-heading"
        className="rounded-2xl bg-lime p-6 text-forest-deep sm:p-8"
      >
        <h2
          id="public-next-heading"
          className="font-display text-2xl font-bold"
        >
          What would your bill look like?
        </h2>
        <p className="mt-1">One sentence about your workload is enough.</p>
        <Link
          href="/#workload"
          className="mt-5 inline-flex min-h-12 items-center justify-center rounded-xl bg-forest-deep px-6 py-3 text-base font-bold text-white transition-colors hover:bg-forest"
        >
          Price my own workload
        </Link>
        <ShareButtons
          url={`${readSiteUrl()}/report/${report.id}`}
          optimization={optimization}
        />
      </section>

      <Assumptions>
        This page never shows an email, name or company.
      </Assumptions>
    </div>
  );
}
