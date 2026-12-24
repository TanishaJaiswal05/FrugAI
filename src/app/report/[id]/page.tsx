import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, cache } from "react";
import Notice from "@/components/Notice";
import PublicReportView from "@/components/PublicReportView";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { loadPublicReport } from "@/lib/reports/public";
import { formatUsd } from "@/lib/workload/labels";
import { annualSavingsUsd, buildWorkloadReport } from "@/lib/workload/report";

/**
 * The page streams the report inside Suspense (Cache Components sends a 200
 * shell first), so malformed or missing share ids are turned into a real 404
 * by `src/proxy.ts` before this page renders. `notFound()` here covers the
 * rare race where a report disappears between the proxy check and the read.
 * Loads are wrapped in React's cache() to dedupe calls within a render scope.
 */
const getReport = cache((id: string) => loadPublicReport(id));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const result = await getReport(id);
  if (result.status === "not_found") {
    notFound();
  }
  if (result.status !== "ok") {
    return {
      title: "Shared LLM savings report · FrugAI",
      description:
        "A shared, read-only FrugAI estimate of how much an LLM workload bill can shrink using sourced list prices.",
      robots: { index: false, follow: true },
    };
  }

  const { optimization } = buildWorkloadReport(result.report.workload);
  const title = `From ${formatUsd(optimization.baselineMonthlyUsd)} to ${formatUsd(optimization.optimizedMonthlyUsd)}/mo: LLM savings report · FrugAI`;
  const description = `A shared FrugAI estimate: save ${formatUsd(optimization.totalSavingsUsd)}/month (${formatUsd(annualSavingsUsd(optimization.totalSavingsUsd))}/year) using sourced list prices and five marginal levers.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      url: `/report/${result.report.id}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

async function ReportBody({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getReport(id);

  if (result.status === "not_found") notFound();

  if (result.status === "unavailable") {
    return (
      <Notice
        title="Shared reports are unavailable"
        body="We can’t reach the report store right now. Try this link again later, or price your own workload."
        action="Estimate my bill"
      />
    );
  }

  return <PublicReportView report={result.report} />;
}

function ReportLoading() {
  return (
    <div role="status" aria-live="polite" className="min-h-[60svh]">
      <h1 className="text-4xl font-semibold tracking-[-0.03em] text-ink-soft sm:text-6xl">
        Loading the report
      </h1>
    </div>
  );
}

export default function ReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <>
      <SiteHeader />
      <main
        id="main-content"
        className="mx-auto min-h-[calc(100svh-12rem)] w-full max-w-3xl px-4 pt-8 sm:px-6 sm:pt-12"
      >
        <Suspense fallback={<ReportLoading />}>
          <ReportBody params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
