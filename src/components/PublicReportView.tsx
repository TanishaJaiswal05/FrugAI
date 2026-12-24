import Link from "next/link";
import Assumptions from "@/components/report/Assumptions";
import BillWaterfall from "@/components/report/BillWaterfall";
import LineBreakdown from "@/components/report/LineBreakdown";
import ReportHeadline from "@/components/report/ReportHeadline";
import ShareButtons from "@/components/ShareButtons";
import { primaryButton } from "@/components/ui";
import type { PublicReport } from "@/lib/reports/public";
import { readSiteUrl } from "@/lib/site";
import { formatCheckedDate } from "@/lib/workload/labels";
import { buildWorkloadReport } from "@/lib/workload/report";

/**
 * Read-only public report rendered on the server from the stored workload.
 * It recomputes the deterministic engine in the same way as /results, so the
 * numbers always match the shared inputs and no private lead data is needed.
 */
export default function PublicReportView({ report }: { report: PublicReport }) {
  const { optimization, lines } = buildWorkloadReport(report.workload);

  return (
    <div className="space-y-14">
      <div className="space-y-10">
        <ReportHeadline optimization={optimization}>
          <Link href="/" className={primaryButton}>
            Estimate my bill
          </Link>
          <p className="px-2 text-[15px] text-ink-soft">
            Shared {formatCheckedDate(report.createdAt.slice(0, 10))}
          </p>
        </ReportHeadline>
        <BillWaterfall optimization={optimization} />
      </div>

      <LineBreakdown lines={lines} />
      <Assumptions />

      <section
        aria-labelledby="public-next-heading"
        className="flex flex-col items-center text-center"
      >
        <h2
          id="public-next-heading"
          className="text-2xl font-semibold tracking-tight"
        >
          What would your bill look like?
        </h2>
        <Link href="/" className={`${primaryButton} mb-3 mt-5`}>
          Estimate my bill
        </Link>
        <ShareButtons
          url={`${readSiteUrl()}/report/${report.id}`}
          optimization={optimization}
        />
      </section>
    </div>
  );
}
