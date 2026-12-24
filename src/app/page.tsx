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
  latestCheckedOn,
} from "@/lib/workload/labels";
import { annualSavingsUsd, buildWorkloadReport } from "@/lib/workload/report";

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
  const previewAnnual = formatUsd(
    annualSavingsUsd(preview.optimization.totalSavingsUsd),
  );
  const previewPct = Math.round(preview.optimization.savingsPct * 100);
  const checkedDate = formatCheckedDate(latestCheckedOn(MODELS));
  return (
    <>
      <SiteHeader active="home" />
      <main id="main-content">
        <section
          aria-labelledby="hero-heading"
          className="border-b border-line bg-card/40"
        >
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 pb-12 pt-10 sm:px-6 sm:pb-16 sm:pt-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-14 lg:px-8 lg:pb-20 lg:pt-20">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-leaf/30 bg-mint px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-leaf-dark">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-leaf"
                />
                Free · no signup
              </p>
              <h1
                id="hero-heading"
                className="mt-5 max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-[-0.02em] text-forest-deep sm:text-5xl lg:text-6xl"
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
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-forest px-6 py-3 text-base font-bold text-white shadow-[4px_4px_0_var(--color-lime)] transition-colors hover:bg-forest-deep"
                >
                  Get my free savings report
                  <span aria-hidden="true">→</span>
                </a>
                <a
                  href="#how-it-works"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-forest/25 bg-card px-5 py-3 text-base font-bold text-forest-deep transition-colors hover:bg-mint"
                >
                  How it works
                </a>
              </div>

              <ul className="mt-8 grid gap-2.5 text-sm font-medium text-ink-soft sm:grid-cols-2">
                <li className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-leaf text-[10px] font-bold text-white"
                  >
                    ✓
                  </span>
                  <span>
                    {MODELS.length} models, prices checked {checkedDate}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-leaf text-[10px] font-bold text-white"
                  >
                    ✓
                  </span>
                  <span>No AI in the cost maths</span>
                </li>
                <li className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-leaf text-[10px] font-bold text-white"
                  >
                    ✓
                  </span>
                  <span>Honest when savings are small</span>
                </li>
                <li className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-leaf text-[10px] font-bold text-white"
                  >
                    ✓
                  </span>
                  <span>Drafts saved in your browser</span>
                </li>
              </ul>
            </div>

            <aside
              aria-labelledby="preview-heading"
              className="self-start rounded-3xl border border-line bg-card p-5 shadow-[6px_6px_0_var(--color-line)] sm:p-6"
            >
              <div className="flex items-center justify-between gap-3">
                <p
                  id="preview-heading"
                  className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-ink-soft"
                >
                  A worked example
                </p>
                <span className="rounded-full bg-lime px-2.5 py-1 text-xs font-bold text-forest-deep">
                  −{previewPct}% / month
                </span>
              </div>
              <div className="mt-4 flex flex-col gap-3 border-b border-dashed border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-sm text-ink-soft">Today</p>
                  <p className="font-display text-3xl font-bold tabular-nums text-ink">
                    {previewBaseline}
                    <span className="font-sans text-sm font-medium text-ink-soft">
                      /mo
                    </span>
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="hidden pb-1 text-2xl text-leaf sm:inline"
                >
                  →
                </span>
                <div className="sm:text-right">
                  <p className="text-sm text-ink-soft">After FrugAI</p>
                  <p className="font-display text-3xl font-bold tabular-nums text-leaf-dark">
                    {previewOptimized}
                    <span className="font-sans text-sm font-medium text-ink-soft">
                      /mo
                    </span>
                  </p>
                </div>
              </div>
              <p className="mt-4 flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold text-ink-soft">
                  Annual saving
                </span>
                <span className="font-display text-2xl font-bold tabular-nums text-forest-deep">
                  {previewAnnual}
                </span>
              </p>
              <p className="mt-4 text-xs leading-relaxed text-ink-soft">
                {formatInteger(sampleLine.requestsPerMonth)}{" "}
                {TASK_SHORT_LABELS[sampleLine.taskType]} requests a month on{" "}
                {preview.lines[0].currentModel.displayName}
              </p>
            </aside>
          </div>
        </section>

        <section
          id="workload"
          aria-labelledby="workload-heading"
          className="mx-auto w-full max-w-6xl scroll-mt-4 px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
        >
          <div className="mb-6 max-w-2xl">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-leaf-dark">
              Step 1
            </p>
            <h2
              id="workload-heading"
              className="mt-1 font-display text-3xl font-bold text-forest-deep sm:text-4xl"
            >
              Enter your workload
            </h2>
            <p className="mt-2 text-base leading-relaxed text-ink-soft">
              Describe it, load an example, or fill in the form.
            </p>
          </div>
          <WorkloadForm />
        </section>

        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="scroll-mt-4 border-t border-line bg-card/60"
        >
          <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-leaf-dark">
                Why trust the number
              </p>
              <h2
                id="how-heading"
                className="mt-1 font-display text-3xl font-bold text-forest-deep sm:text-4xl"
              >
                Sourced prices, pure arithmetic, honest answers.
              </h2>
            </div>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              <article className="rounded-2xl border border-line bg-card p-5 shadow-[4px_4px_0_var(--color-line)]">
                <p className="font-mono text-xs font-bold text-leaf-dark">
                  01 · PRICES
                </p>
                <h3 className="mt-2 font-display text-xl font-bold text-forest-deep">
                  Checked at the source
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  Every price comes from the provider’s own page, checked{" "}
                  {checkedDate}.
                </p>
              </article>
              <article className="rounded-2xl border border-line bg-card p-5 shadow-[4px_4px_0_var(--color-line)]">
                <p className="font-mono text-xs font-bold text-leaf-dark">
                  02 · LEVERS
                </p>
                <h3 className="mt-2 font-display text-xl font-bold text-forest-deep">
                  Five levers, fixed order
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  Each saving applies to the bill the last one left, so nothing
                  is counted twice.
                </p>
              </article>
              <article className="rounded-2xl border border-line bg-card p-5 shadow-[4px_4px_0_var(--color-line)]">
                <p className="font-mono text-xs font-bold text-leaf-dark">
                  03 · HONESTY
                </p>
                <h3 className="mt-2 font-display text-xl font-bold text-forest-deep">
                  It says when not to bother
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  If switching isn’t worth the effort, we say so.
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
