import type { ReactNode } from "react";
import type { ModelOption, WorkloadOptimization } from "@/lib/engine";
import {
  LEVER_LABELS,
  PROVIDER_LABELS,
  QUALITY_SHORT_LABELS,
  TASK_SHORT_LABELS,
  formatInteger,
  formatSharePct,
  formatUsd,
  formatUsdHeadline,
  tierLabel,
} from "@/lib/workload/labels";
import {
  annualSavingsUsd,
  assumptionLines,
  describeTradeoff,
  leverChartText,
  savingsBand,
  type LineReport,
} from "@/lib/workload/report";

/**
 * Report sections shared by the private results page and the public share
 * page, so both always show the same numbers in the same way. No hooks here:
 * the public page renders these on the server.
 */

export function SavingsHeadline({
  optimization,
  children,
}: {
  optimization: WorkloadOptimization;
  /** Actions shown under the numbers. */
  children?: ReactNode;
}) {
  const { baselineMonthlyUsd, optimizedMonthlyUsd, totalSavingsUsd } =
    optimization;
  const annual = annualSavingsUsd(totalSavingsUsd);
  const band = savingsBand(baselineMonthlyUsd, totalSavingsUsd);
  const nothingToSave = band === "no_spend" || band === "already_efficient";

  return (
    <section
      aria-labelledby="headline-heading"
      className="on-dark rounded-2xl bg-forest-deep p-6 text-white sm:p-10"
    >
      <h1
        id="headline-heading"
        className="font-display text-4xl font-bold leading-tight tracking-tight sm:text-6xl"
      >
        {nothingToSave ? (
          "Nothing worth changing"
        ) : (
          <>
            Save{" "}
            <span className="text-lime">{formatUsdHeadline(annual)}</span> a
            year
          </>
        )}
      </h1>
      <dl className="mt-8 flex flex-wrap gap-x-12 gap-y-5">
        <Figure
          label="Current monthly"
          value={formatUsd(baselineMonthlyUsd)}
        />
        <Figure
          label="Optimised monthly"
          value={formatUsd(optimizedMonthlyUsd)}
        />
        <Figure
          label="Lower bill"
          value={`${Math.round(optimization.savingsPct * 100)}%`}
        />
      </dl>
      {children ? (
        <div className="mt-8 flex flex-wrap gap-3">{children}</div>
      ) : null}
    </section>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-mist">{label}</dt>
      <dd className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">
        {value}
      </dd>
    </div>
  );
}

export function LeverChart({
  optimization,
}: {
  optimization: WorkloadOptimization;
}) {
  const { levers, totalSavingsUsd } = optimization;
  const max = Math.max(...levers.map((lever) => lever.savingsUsd), 0);

  return (
    <section
      aria-labelledby="levers-heading"
      className="rounded-2xl border border-line bg-card p-5 sm:p-8"
    >
      <h2
        id="levers-heading"
        className="font-display text-2xl font-bold text-forest-deep"
      >
        Where the savings come from
      </h2>
      <div
        role="img"
        aria-label={leverChartText(levers, totalSavingsUsd)}
        className="mt-6 space-y-4"
      >
        {levers.map((lever) => {
          const active = max > 0 && lever.savingsUsd > 0;
          return (
            <div
              key={lever.lever}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[11rem_minmax(0,1fr)_6rem]"
            >
              <span
                className={`text-sm font-semibold ${active ? "text-ink" : "text-ink-soft"}`}
              >
                {LEVER_LABELS[lever.lever]}
              </span>
              <span className="order-last col-span-2 h-3 overflow-hidden rounded-full bg-paper-deep sm:order-none sm:col-span-1">
                <span
                  className="block h-full rounded-full bg-leaf"
                  style={{
                    width: active
                      ? `${Math.max((lever.savingsUsd / max) * 100, 2)}%`
                      : 0,
                  }}
                />
              </span>
              <span className="text-right text-sm font-semibold tabular-nums text-ink">
                {formatUsd(lever.savingsUsd)}
              </span>
            </div>
          );
        })}
      </div>
      <p className="mt-6 flex items-baseline justify-between gap-4 border-t border-line pt-4 font-semibold text-ink">
        Total per month
        <span className="text-xl font-bold tabular-nums text-leaf-dark">
          {formatUsd(totalSavingsUsd)}
        </span>
      </p>
    </section>
  );
}

export function LineBreakdown({ lines }: { lines: LineReport[] }) {
  return (
    <section aria-labelledby="lines-heading" className="space-y-4">
      <h2
        id="lines-heading"
        className="font-display text-2xl font-bold text-forest-deep"
      >
        What to change
      </h2>
      {lines.map((lineReport, index) => (
        <LineCard
          key={lineReport.line.id}
          lineReport={lineReport}
          headingId={`line-result-heading-${index}`}
        />
      ))}
    </section>
  );
}

function LineCard({
  lineReport,
  headingId,
}: {
  lineReport: LineReport;
  headingId: string;
}) {
  const { line, currentModel, optimization, options, recommendedChange, reason } =
    lineReport;
  const currentOption = options.find((option) => option.isCurrent);

  return (
    <article
      aria-labelledby={headingId}
      className="rounded-2xl border border-line bg-card p-5 sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <h3 id={headingId} className="break-words text-xl font-bold text-ink">
          {line.label}
        </h3>
        <p className="rounded-full bg-mint px-3 py-1 text-sm font-bold tabular-nums text-leaf-dark">
          Saves {formatUsd(optimization.savingsUsd)}/mo
        </p>
      </div>

      <dl className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-ink-soft">Now</dt>
          <dd className="mt-1 font-semibold text-ink">
            {currentModel.displayName}
          </dd>
          <dd className="text-2xl font-bold tabular-nums text-ink">
            {formatUsd(optimization.baselineUsd)}
            <PerMonth />
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Recommended</dt>
          <dd className="mt-1 font-semibold text-ink">{recommendedChange}</dd>
          <dd className="text-2xl font-bold tabular-nums text-leaf-dark">
            {formatUsd(optimization.optimizedUsd)}
            <PerMonth />
          </dd>
        </div>
      </dl>
      <p className="mt-4 text-sm leading-relaxed text-ink-soft">{reason}</p>

      <h4 className="mt-7 text-sm font-bold text-ink">
        Top {options.length} model options{" "}
        <span className="font-normal text-ink-soft">
          after caching and batch
        </span>
      </h4>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {options.map((option) => (
          <OptionRow
            key={option.modelId}
            option={option}
            tradeoff={describeTradeoff(option, line, currentOption)}
          />
        ))}
      </ul>

      <Disclosure summary="Inputs and calculation">
        <p className="text-sm leading-relaxed text-ink-soft">
          {formatInteger(line.requestsPerMonth)}{" "}
          {TASK_SHORT_LABELS[line.taskType]} requests/month,{" "}
          {formatInteger(line.avgInputTokens)} input and{" "}
          {formatInteger(line.avgOutputTokens)} output tokens,{" "}
          {formatSharePct(line.repeatedPrefixShare)} repeated prefix,{" "}
          {formatSharePct(line.batchableShare)} batchable,{" "}
          {QUALITY_SHORT_LABELS[line.quality]} quality. Model options
          exclude routing and committed capacity.
        </p>
        <ol className="mt-4 space-y-3 text-sm">
          {optimization.steps.map((step) => (
            <li
              key={step.lever}
              className="grid gap-x-4 gap-y-0.5 sm:grid-cols-[10rem_minmax(0,1fr)_6rem]"
            >
              <span className="font-semibold text-ink">
                {LEVER_LABELS[step.lever]}
              </span>
              <span className="leading-relaxed text-ink-soft">{step.note}</span>
              <span className="font-semibold tabular-nums text-ink sm:text-right">
                {formatUsd(step.savings)}
              </span>
            </li>
          ))}
        </ol>
      </Disclosure>
    </article>
  );
}

function PerMonth() {
  return <span className="text-sm font-medium text-ink-soft">/mo</span>;
}

function OptionRow({
  option,
  tradeoff,
}: {
  option: ModelOption;
  tradeoff: string;
}) {
  return (
    <li className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 py-3 text-sm sm:grid-cols-[13rem_7rem_9rem_minmax(0,1fr)]">
      <p className="font-semibold text-ink">
        {option.displayName}
        {option.isCurrent ? (
          <span className="ml-2 rounded-full bg-paper-deep px-2 py-0.5 text-xs font-semibold text-ink">
            Current
          </span>
        ) : null}
        <span className="block text-xs font-normal text-ink-soft">
          {PROVIDER_LABELS[option.provider]}
        </span>
      </p>
      <p className="text-right font-bold tabular-nums text-ink sm:text-left">
        {formatUsd(option.optimizedUsd)}
        <PerMonth />
      </p>
      <p
        className={`col-span-2 sm:col-span-1 ${option.meetsQuality ? "text-ink-soft" : "font-semibold text-danger"}`}
      >
        {tierLabel(option.tier)}
        {option.meetsQuality ? "" : " (below your bar)"}
      </p>
      <p className="col-span-2 text-ink-soft sm:col-span-1">{tradeoff}</p>
    </li>
  );
}

export function Assumptions({ children }: { children?: ReactNode }) {
  return (
    <section
      aria-label="Assumptions"
      className="rounded-2xl border border-line bg-card px-5 pb-5 sm:px-8"
    >
      <Disclosure summary="Assumptions behind these numbers">
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-soft">
          {assumptionLines().map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Disclosure>
      <p className="mt-1 text-sm text-ink-soft">
        An estimate from published list prices, not a provider quote. {children}
      </p>
    </section>
  );
}

function Disclosure({
  summary,
  children,
}: {
  summary: string;
  children: ReactNode;
}) {
  return (
    <details className="group mt-4">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg text-sm font-semibold text-leaf-dark hover:underline [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden="true"
          className="transition-transform group-open:rotate-90"
        >
          ›
        </span>
        {summary}
      </summary>
      <div className="pb-3 pt-2">{children}</div>
    </details>
  );
}
