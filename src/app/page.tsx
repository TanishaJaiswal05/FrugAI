import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import WorkloadForm from "@/components/WorkloadForm";
import { MODELS } from "@/lib/pricing/models";
import { validateDraft, createDefaultDraft } from "@/lib/workload/form";
import {
  TASK_SHORT_LABELS,
  formatCheckedDate,
  formatInteger,
  formatUsd,
  formatUsdHeadline,
  latestCheckedOn,
} from "@/lib/workload/labels";
import { annualSavingsUsd, buildWorkloadReport } from "@/lib/workload/report";

const TRUST_POINTS = [
  {
    title: "Official prices",
    body: "Every price comes from the provider’s own page, with the date we checked it.",
  },
  {
    title: "No double-counting",
    body: "Each saving applies only to the bill left after the previous one. No AI does the maths.",
  },
  {
    title: "Honest when it’s small",
    body: "If switching isn’t worth the effort, we say so.",
  },
];

export default function Home() {
  const defaultValidation = validateDraft(createDefaultDraft());
  if (!defaultValidation.workload) {
    throw new Error("The default workload must be valid.");
  }
  const previewWorkload = defaultValidation.workload;
  const preview = buildWorkloadReport(previewWorkload);
  const sampleLine = previewWorkload.lines[0];
  const previewBaseline = formatUsd(preview.optimization.baselineMonthlyUsd);
  const previewOptimized = formatUsd(preview.optimization.optimizedMonthlyUsd);
  const previewAnnual = formatUsdHeadline(
    annualSavingsUsd(preview.optimization.totalSavingsUsd),
  );
  const checkedDate = formatCheckedDate(latestCheckedOn(MODELS));

  return (
    <>
      <SiteHeader active="home" />
      <main id="main-content">
        <section
          aria-labelledby="hero-heading"
          className="border-b border-line"
        >
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 pb-12 pt-10 sm:px-6 sm:pb-16 sm:pt-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-14 lg:px-8 lg:pb-20 lg:pt-20">
            <div>
              <h1
                id="hero-heading"
                className="max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-[-0.02em] text-forest-deep sm:text-5xl lg:text-6xl"
              >
                Your LLM bill has a floor.{" "}
                <span className="relative inline-block">
                  Find it.
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1 left-0 h-2.5 w-full -rotate-1 rounded-full bg-lime sm:h-3"
                  />
                </span>
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft sm:text-xl">
                Describe your workload and see what cheaper models, caching and
                batching would save. Every price is sourced.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <a
                  href="#workload"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-forest px-6 py-3 text-base font-bold text-white transition-colors hover:bg-forest-deep"
                >
                  Get my free savings report
                </a>
              </div>

              <p className="mt-4 text-sm text-ink-soft">
                No signup. {MODELS.length} models, prices checked {checkedDate}.
              </p>
            </div>

            <aside
              aria-labelledby="preview-heading"
              className="self-center rounded-2xl bg-forest-deep p-6 text-white sm:p-8"
            >
              <h2 id="preview-heading" className="text-sm text-mist">
                Example: {formatInteger(sampleLine.requestsPerMonth)}{" "}
                {TASK_SHORT_LABELS[sampleLine.taskType]} requests a month
              </h2>
              <p className="mt-3 font-display text-4xl font-bold sm:text-5xl">
                Save <span className="text-lime">{previewAnnual}</span> a year
              </p>
              <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
                <div>
                  <dt className="text-sm text-mist">Today</dt>
                  <dd className="mt-1 text-lg font-bold tabular-nums sm:text-2xl">
                    {previewBaseline}/mo
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-mist">Optimised</dt>
                  <dd className="mt-1 text-lg font-bold tabular-nums sm:text-2xl">
                    {previewOptimized}/mo
                  </dd>
                </div>
              </dl>
            </aside>
          </div>
        </section>

        <section
          id="workload"
          aria-labelledby="workload-heading"
          className="mx-auto w-full max-w-6xl scroll-mt-4 px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
        >
          <h2
            id="workload-heading"
            className="mb-6 font-display text-3xl font-bold text-forest-deep sm:text-4xl"
          >
            What do you run?
          </h2>
          <WorkloadForm />
        </section>

        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="scroll-mt-4 border-t border-line"
        >
          <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <h2
              id="how-heading"
              className="font-display text-3xl font-bold text-forest-deep"
            >
              Why trust the number
            </h2>
            <div className="mt-8 grid gap-8 md:grid-cols-3">
              {TRUST_POINTS.map((point) => (
                <div key={point.title}>
                  <h3 className="text-lg font-bold text-ink">{point.title}</h3>
                  <p className="mt-1.5 leading-relaxed text-ink-soft">
                    {point.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
