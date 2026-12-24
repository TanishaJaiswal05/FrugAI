import Link from "next/link";
import ShareButtons from "@/components/ShareButtons";
import { MODELS } from "@/lib/pricing/models";
import type { PublicReport } from "@/lib/reports/public";
import { readSiteUrl } from "@/lib/site";
import {
  LEVER_LABELS,
  PROVIDER_LABELS,
  formatCheckedDate,
  formatInteger,
  formatListPrice,
  formatUsd,
  tierLabel,
} from "@/lib/workload/labels";
import {
  annualSavingsUsd,
  assumptionLines,
  buildWorkloadReport,
  describeTradeoff,
  leverChartText,
  savingsBand,
} from "@/lib/workload/report";

/**
 * Read-only public report rendered on the server from the stored workload.
 * It recomputes the deterministic engine in the same way as /results, so the
 * numbers always match the shared inputs and no private lead data is needed.
 */
export default function PublicReportView({ report }: { report: PublicReport }) {
  const built = buildWorkloadReport(report.workload);
  const assumptions = assumptionLines();
  const { optimization, lines } = built;
  const band = savingsBand(
    optimization.baselineMonthlyUsd,
    optimization.totalSavingsUsd,
  );
  const annualUsd = annualSavingsUsd(optimization.totalSavingsUsd);
  const savingsPct = Math.round(optimization.savingsPct * 100);
  const chartText = leverChartText(
    optimization.levers,
    optimization.totalSavingsUsd,
  );
  const maxLeverSaving = Math.max(
    ...optimization.levers.map((lever) => lever.savingsUsd),
    0,
  );
  const createdDate = formatCheckedDate(report.createdAt.slice(0, 10));
  const smallOrEfficient =
    band === "no_spend" || band === "already_efficient" || band === "small";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-leaf-dark">
            Shared estimate · read-only
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            {lines.length} workload {lines.length === 1 ? "line" : "lines"} ·{" "}
            {MODELS.length} models compared · deterministic engine · shared{" "}
            {createdDate}
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl bg-forest px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-forest-deep sm:self-auto"
        >
          Price my own workload
          <span aria-hidden="true">→</span>
        </Link>
      </div>

      <section
        aria-labelledby="public-headline-heading"
        className="on-dark rounded-3xl bg-forest-deep p-5 text-white shadow-[8px_8px_0_var(--color-lime)] sm:p-8"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-lime">
              Monthly bill, re-priced
            </p>
            <h1
              id="public-headline-heading"
              className="mt-2 max-w-3xl font-display text-3xl font-bold leading-[1.08] tracking-tight sm:text-5xl"
            >
              From {formatUsd(optimization.baselineMonthlyUsd)} to{" "}
              {formatUsd(optimization.optimizedMonthlyUsd)} a month.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-mist">
              That’s {formatUsd(optimization.totalSavingsUsd)} back every month
              — about {formatUsd(annualUsd)} a year — after five levers applied
              in order to published list prices.
            </p>
          </div>
          <div className="shrink-0 rounded-2xl bg-lime px-5 py-4 text-forest-deep">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em]">
              Annual savings
            </p>
            <p className="mt-1 font-display text-3xl font-bold sm:text-4xl">
              {formatUsd(annualUsd)}
            </p>
            <p className="mt-1 text-sm font-semibold">
              {savingsPct}% lower monthly bill
            </p>
          </div>
        </div>

        <dl className="mt-7 grid overflow-hidden rounded-2xl border border-white/15 bg-white/[0.06] sm:grid-cols-3">
          <div className="border-b border-white/15 p-4 sm:border-b-0 sm:border-r">
            <dt className="text-sm font-medium text-mist">Current monthly</dt>
            <dd className="mt-1 font-display text-2xl font-bold tabular-nums sm:text-3xl">
              {formatUsd(optimization.baselineMonthlyUsd)}
            </dd>
            <dd className="mt-0.5 text-xs text-mist">List prices, no levers</dd>
          </div>
          <div className="border-b border-white/15 p-4 sm:border-b-0 sm:border-r">
            <dt className="text-sm font-medium text-mist">Optimized monthly</dt>
            <dd className="mt-1 font-display text-2xl font-bold tabular-nums text-lime sm:text-3xl">
              {formatUsd(optimization.optimizedMonthlyUsd)}
            </dd>
            <dd className="mt-0.5 text-xs text-mist">
              After all applicable levers
            </dd>
          </div>
          <div className="p-4">
            <dt className="text-sm font-medium text-mist">Monthly savings</dt>
            <dd className="mt-1 font-display text-2xl font-bold tabular-nums sm:text-3xl">
              {formatUsd(optimization.totalSavingsUsd)}
            </dd>
            <dd className="mt-0.5 text-xs text-mist">
              Marginal levers, no double-counting
            </dd>
          </div>
        </dl>
      </section>

      {smallOrEfficient ? (
        <section
          aria-labelledby="public-honest-heading"
          className="rounded-3xl border border-amber/70 bg-amber-bg p-5 sm:p-7"
        >
          <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-amber-ink">
            Straight answer
          </p>
          <h2
            id="public-honest-heading"
            className="mt-1.5 font-display text-2xl font-bold text-ink sm:text-3xl"
          >
            {band === "already_efficient"
              ? "Already efficient — under $1/month of modelled savings."
              : band === "no_spend"
                ? "Nothing to optimize yet: there’s no monthly bill."
                : `Real but small: ${formatUsd(optimization.totalSavingsUsd)}/month, under $50.`}
          </h2>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-ink">
            {band === "already_efficient"
              ? `The modelled saving is ${formatUsd(optimization.totalSavingsUsd)}/month (${formatUsd(annualUsd)}/year) — under $1, too small to act on.`
              : band === "no_spend"
                ? "A $0.00 bill has no modelled saving to report."
                : `That’s about ${formatUsd(annualUsd)}/year. It may justify a low-effort tweak, but not a big migration — so we won’t dress it up as one.`}
          </p>
        </section>
      ) : null}

      <section
        aria-labelledby="public-levers-heading"
        className="rounded-3xl border border-line bg-card p-5 shadow-[6px_6px_0_var(--color-line)] sm:p-7"
      >
        <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-leaf-dark">
          Where the savings come from
        </p>
        <h2
          id="public-levers-heading"
          className="mt-1 font-display text-2xl font-bold text-forest-deep sm:text-3xl"
        >
          Five levers, counted once each
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-soft">
          Each lever acts on the bill the previous one left behind, so these
          bars add up exactly to the total savings — nothing is double-counted.
          A lever worth less than $0.01/month is skipped.
        </p>

        <figure className="mt-6">
          <figcaption className="sr-only">
            Marginal monthly savings by lever for this workload.
          </figcaption>
          <div role="img" aria-label={chartText} className="space-y-3">
            {optimization.levers.map((lever) => {
              const width =
                maxLeverSaving > 0 && lever.savingsUsd > 0
                  ? Math.max((lever.savingsUsd / maxLeverSaving) * 100, 3)
                  : 0;
              return (
                <div
                  key={lever.lever}
                  className="grid grid-cols-[7.5rem_minmax(0,1fr)_5.75rem] items-center gap-3 sm:grid-cols-[10.5rem_minmax(0,1fr)_7rem]"
                >
                  <span className="text-sm font-semibold text-ink">
                    {LEVER_LABELS[lever.lever]}
                  </span>
                  <span className="relative h-7 overflow-hidden rounded-md bg-paper-deep">
                    <span
                      className="absolute inset-y-0 left-0 rounded-md bg-leaf"
                      style={{ width: `${width}%` }}
                    />
                  </span>
                  <span className="text-right font-mono text-sm font-semibold tabular-nums text-ink">
                    {formatUsd(lever.savingsUsd)}
                  </span>
                </div>
              );
            })}
          </div>
        </figure>

        <div className="mt-5 flex items-center justify-between gap-4 border-t border-dashed border-line pt-4">
          <span className="font-semibold text-ink">Total monthly savings</span>
          <span className="font-display text-2xl font-bold tabular-nums text-leaf-dark">
            {formatUsd(optimization.totalSavingsUsd)}
          </span>
        </div>
      </section>

      <section aria-labelledby="public-lines-heading" className="space-y-5">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-leaf-dark">
            Line by line
          </p>
          <h2
            id="public-lines-heading"
            className="mt-1 font-display text-2xl font-bold text-forest-deep sm:text-3xl"
          >
            What changes, why, and the runner-up models
          </h2>
        </div>
        {lines.map((lineReport, index) => (
          <article
            key={lineReport.line.id}
            aria-labelledby={`public-line-heading-${index}`}
            className="rounded-3xl border border-line bg-card p-5 shadow-[6px_6px_0_var(--color-line)] sm:p-7"
          >
            <div className="flex min-w-0 items-start gap-3 border-b border-line/80 pb-4">
              <span
                aria-hidden="true"
                className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-forest font-mono text-sm font-bold text-lime"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0">
                <h3
                  id={`public-line-heading-${index}`}
                  className="break-words font-display text-2xl font-bold text-forest-deep"
                >
                  {lineReport.line.label}
                </h3>
                <p className="mt-1 text-sm text-ink-soft">
                  {lineReport.currentModel.displayName} ·{" "}
                  {PROVIDER_LABELS[lineReport.currentModel.provider]} ·{" "}
                  {formatInteger(lineReport.line.requestsPerMonth)} requests/mo
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-line bg-paper/50 p-4">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                  Current setup
                </p>
                <p className="mt-1.5 font-bold text-ink">
                  {lineReport.currentModel.displayName}
                </p>
                <p className="mt-1 text-sm text-ink-soft">
                  {formatListPrice(lineReport.currentModel)}
                </p>
                <p className="mt-3 font-display text-2xl font-bold tabular-nums text-ink">
                  {formatUsd(lineReport.optimization.baselineUsd)}
                  <span className="font-sans text-xs font-medium text-ink-soft">
                    /mo
                  </span>
                </p>
              </div>
              <div className="rounded-2xl border border-leaf/30 bg-mint/60 p-4">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-leaf-dark">
                  Recommended change
                </p>
                <p className="mt-1.5 font-bold text-forest-deep">
                  {lineReport.recommendedChange}
                </p>
                <p className="mt-3 font-display text-2xl font-bold tabular-nums text-leaf-dark">
                  {formatUsd(lineReport.optimization.optimizedUsd)}
                  <span className="font-sans text-xs font-medium text-ink-soft">
                    /mo after levers
                  </span>
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-card p-4">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                  Line savings
                </p>
                <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-leaf-dark">
                  {formatUsd(lineReport.optimization.savingsUsd)}
                  <span className="font-sans text-xs font-medium text-ink-soft">
                    /mo
                  </span>
                </p>
                <p className="mt-1 text-sm text-ink-soft">
                  {formatUsd(
                    annualSavingsUsd(lineReport.optimization.savingsUsd),
                  )}
                  /year
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-2xl border border-leaf/25 bg-mint/50 px-4 py-3 text-sm leading-relaxed text-ink">
              <span className="font-bold text-forest-deep">Why: </span>
              {lineReport.reason}
            </p>

            <div className="mt-6">
              <h4 className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-ink-soft">
                Top {lineReport.options.length} model options for this line
              </h4>
              <ul className="mt-4 grid gap-4 lg:grid-cols-3">
                {lineReport.options.map((option) => {
                  const lineCurrent = lineReport.options.find(
                    (item) => item.isCurrent,
                  );
                  const tradeoff = describeTradeoff(
                    option,
                    lineReport.line,
                    lineCurrent,
                  );
                  return (
                    <li
                      key={option.modelId}
                      className={`flex flex-col rounded-2xl border p-4 ${
                        option.isCurrent
                          ? "border-forest/40 bg-mint/40"
                          : "border-line bg-paper/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="break-words font-bold text-ink">
                            {option.displayName}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-soft">
                            {PROVIDER_LABELS[option.provider]}
                          </p>
                        </div>
                        {option.isCurrent ? (
                          <span className="shrink-0 rounded-full bg-forest px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                            Current
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-3 font-display text-2xl font-bold tabular-nums text-forest-deep">
                        {formatUsd(option.optimizedUsd)}
                        <span className="font-sans text-xs font-medium text-ink-soft">
                          /mo on this line
                        </span>
                      </p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <span className="rounded-full border border-line bg-card px-2.5 py-1 text-xs font-semibold text-ink">
                          {tierLabel(option.tier)}
                        </span>
                        {option.meetsQuality ? (
                          <span className="rounded-full bg-mint px-2.5 py-1 text-xs font-semibold text-leaf-dark">
                            Meets your bar
                          </span>
                        ) : (
                          <span className="rounded-full bg-danger-bg px-2.5 py-1 text-xs font-semibold text-danger">
                            Below your bar
                          </span>
                        )}
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                        {tradeoff}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          </article>
        ))}
      </section>

      <section
        aria-labelledby="public-next-heading"
        className="rounded-3xl border-2 border-forest-deep bg-lime p-5 text-forest-deep shadow-[6px_6px_0_var(--color-forest-deep)] sm:p-7"
      >
        <h2
          id="public-next-heading"
          className="font-display text-2xl font-bold sm:text-3xl"
        >
          What would your bill look like?
        </h2>
        <p className="mt-2 max-w-2xl text-base leading-relaxed">
          Describe your workload in a sentence and get the same breakdown. Free,
          no signup.
        </p>
        <Link
          href="/#workload"
          className="mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-forest-deep px-6 py-3 text-base font-bold text-white transition-colors hover:bg-forest"
        >
          Price my own workload
          <span aria-hidden="true">→</span>
        </Link>
        <ShareButtons
          url={`${readSiteUrl()}/report/${report.id}`}
          optimization={optimization}
        />
      </section>

      <section
        aria-labelledby="public-assumptions-heading"
        className="rounded-3xl border border-line bg-card p-5 sm:p-7"
      >
        <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-leaf-dark">
          Read the fine print
        </p>
        <h2
          id="public-assumptions-heading"
          className="mt-1 font-display text-2xl font-bold text-forest-deep sm:text-3xl"
        >
          Assumptions behind these numbers
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-soft">
          FrugAI is an estimate, not a provider quote. Prices, quality tiers and
          assumptions live in the repo; change them and the maths changes with
          them. This public link stores only the workload lines — never an email
          address, name or company — and recalculates the estimate from the
          current price list.
        </p>
        <ol className="mt-5 grid gap-3 md:grid-cols-2">
          {assumptions.map((line, index) => (
            <li
              key={line}
              className="flex gap-3 rounded-xl border border-line/80 bg-paper/50 p-4 text-sm leading-relaxed text-ink-soft"
            >
              <span
                aria-hidden="true"
                className="font-mono text-xs font-bold text-leaf-dark"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-col items-start gap-3 border-t border-dashed border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-soft">
            Want your own estimate? Enter your workload — no signup needed.
          </p>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-forest-deep"
          >
            Build my estimate
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
