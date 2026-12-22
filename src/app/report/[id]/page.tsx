import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, cache } from "react";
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
      <section className="mx-auto max-w-2xl rounded-3xl border border-line bg-card p-6 text-center shadow-[6px_6px_0_var(--color-line)] sm:p-10">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-amber-ink">
          Share links unavailable
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold text-forest-deep sm:text-4xl">
          We can’t load shared reports right now.
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-ink-soft">
          The report store isn’t reachable at the moment. You can still price
          your own workload with the free estimator.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-forest px-6 py-3 text-base font-bold text-white transition-colors hover:bg-forest-deep"
        >
          Build my estimate
          <span aria-hidden="true">→</span>
        </Link>
      </section>
    );
  }

  return <PublicReportView report={result.report} />;
}

function ReportLoading() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <h1 className="font-display text-3xl font-bold text-forest-deep sm:text-4xl">
        Loading the shared report…
      </h1>
      <div
        aria-hidden="true"
        className="min-h-[24rem] rounded-3xl border border-line bg-card p-6 shadow-[6px_6px_0_var(--color-line)]"
      >
        <div className="h-4 w-44 rounded bg-paper-deep" />
        <div className="mt-4 h-10 w-3/4 rounded bg-paper-deep" />
        <div className="mt-3 h-4 w-2/3 rounded bg-paper-deep" />
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          <div className="h-24 rounded-2xl bg-paper-deep" />
          <div className="h-24 rounded-2xl bg-paper-deep" />
          <div className="h-24 rounded-2xl bg-paper-deep" />
        </div>
      </div>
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
        className="mx-auto min-h-[calc(100svh-13.5rem)] w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
      >
        <Suspense fallback={<ReportLoading />}>
          <ReportBody params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
