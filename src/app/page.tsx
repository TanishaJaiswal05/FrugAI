import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import WorkloadForm from "@/components/WorkloadForm";
import BillWaterfall from "@/components/report/BillWaterfall";
import { MODELS } from "@/lib/pricing/models";
import { createDefaultDraft, validateDraft } from "@/lib/workload/form";
import {
  TASK_SHORT_LABELS,
  formatCheckedDate,
  formatInteger,
  latestCheckedOn,
} from "@/lib/workload/labels";
import { buildWorkloadReport } from "@/lib/workload/report";

export default function Home() {
  const { workload } = validateDraft(createDefaultDraft());
  if (!workload) throw new Error("The default workload must be valid.");
  const example = buildWorkloadReport(workload);
  const { line, currentModel } = example.lines[0];
  const providerCount = new Set(MODELS.map((model) => model.provider)).size;

  const reasons = [
    [
      "Prices from the source",
      `${MODELS.length} models from ${providerCount} providers, checked against official pages on ${formatCheckedDate(latestCheckedOn(MODELS))}.`,
    ],
    [
      "Arithmetic, not AI",
      "AI can fill in the form. It never touches the cost maths.",
    ],
    [
      "Honest when it’s small",
      "If switching isn’t worth the effort, we say so.",
    ],
  ];

  return (
    <>
      <SiteHeader active="home" />
      <main id="main-content" className="px-4 sm:px-6">
        <section
          aria-labelledby="hero-heading"
          className="mx-auto flex min-h-[calc(100svh-9rem)] w-full max-w-3xl flex-col justify-center pb-10 pt-6"
        >
          <div className="mb-8 text-center">
            <h1
              id="hero-heading"
              className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] sm:text-5xl"
            >
              Your LLM bill has a floor. Find it.
            </h1>
            <p className="mt-3 text-lg text-ink-soft">
              Tell us what you run. See what it should cost. Free, no signup.
            </p>
          </div>
          <WorkloadForm />
        </section>

        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="mx-auto w-full max-w-3xl scroll-mt-6 border-t border-line pt-14"
        >
          <h2
            id="how-heading"
            className="text-3xl font-semibold tracking-[-0.02em]"
          >
            Five cuts, each counted once
          </h2>
          <p className="mb-8 mt-2 max-w-prose text-base leading-relaxed text-ink-soft">
            {formatInteger(line.requestsPerMonth)}{" "}
            {TASK_SHORT_LABELS[line.taskType]} requests a month on{" "}
            {currentModel.displayName}. Every cut starts from what the last one
            left.
          </p>
          <BillWaterfall optimization={example.optimization} />

          <dl className="mt-14 grid gap-8 sm:grid-cols-3">
            {reasons.map(([title, body]) => (
              <div key={title}>
                <dt className="font-semibold">{title}</dt>
                <dd className="mt-1 text-[15px] leading-relaxed text-ink-soft">
                  {body}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
