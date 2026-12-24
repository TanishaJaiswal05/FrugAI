import { ChevronIcon } from "@/components/icons";
import { MODELS } from "@/lib/pricing/models";
import type { QualityTier } from "@/lib/types";
import {
  LEVER_LABELS,
  PROVIDER_LABELS,
  TASK_SHORT_LABELS,
  formatInteger,
  formatListPrice,
  formatSharePct,
  formatUsd,
  tierLabel,
} from "@/lib/workload/labels";
import { describeTradeoff, type LineReport } from "@/lib/workload/report";

const summaryClass =
  "group/summary inline-flex min-h-11 items-center gap-1.5 rounded-lg text-[15px] font-medium text-ink-soft transition-colors hover:text-ink [&_svg]:transition-transform";

/** Four steps, filled up to the model's quality tier for this task. */
function TierMeter({ tier }: { tier: QualityTier | null }) {
  return (
    <span aria-hidden="true" className="inline-flex gap-0.5">
      {[4, 3, 2, 1].map((step) => (
        <span
          key={step}
          className={`h-2.5 w-1.5 rounded-[1px] ${
            tier != null && step >= tier ? "bg-ink" : "bg-line-strong"
          }`}
        />
      ))}
    </span>
  );
}

function ModelOptions({ report }: { report: LineReport }) {
  const { line, options } = report;
  const current = options.find((option) => option.isCurrent);
  const highest = Math.max(...options.map((option) => option.optimizedUsd), 0);
  return (
    <div className="pb-3 pt-2">
      <p className="text-sm text-ink-soft">
        Monthly cost after caching and batch.
      </p>
      <ul className="mt-4 space-y-6">
        {options.map((option) => {
          const model = MODELS.find((item) => item.id === option.modelId);
          return (
            <li key={option.modelId}>
              <div className="flex items-baseline justify-between gap-4">
                <p className="min-w-0 font-medium">
                  {option.displayName}
                  <span className="font-normal text-ink-soft">
                    {" "}
                    {option.isCurrent
                      ? "you use this"
                      : PROVIDER_LABELS[option.provider]}
                  </span>
                </p>
                <p className="font-medium tabular-nums">
                  {formatUsd(option.optimizedUsd)}
                </p>
              </div>
              <div aria-hidden="true" className="mt-1.5 h-2">
                <div
                  className={`h-full min-w-0.5 rounded-[2px] ${
                    option.isCurrent ? "bg-ink" : "bg-save"
                  }`}
                  style={{
                    width: `${highest > 0 ? (option.optimizedUsd / highest) * 100 : 0}%`,
                  }}
                />
              </div>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <span className="inline-flex items-center gap-2">
                  <TierMeter tier={option.tier} />
                  {tierLabel(option.tier)}
                </span>
                <span
                  className={option.meetsQuality ? "text-ink-soft" : "text-danger"}
                >
                  {option.meetsQuality ? "Meets your bar" : "Below your bar"}
                </span>
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                {describeTradeoff(option, line, current)}
                {model ? (
                  <>
                    {" "}
                    <a
                      href={model.pricingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-line-strong underline-offset-4 hover:text-ink"
                    >
                      {formatListPrice(model)}
                    </a>
                  </>
                ) : null}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Calculation({ report }: { report: LineReport }) {
  const { line, optimization } = report;
  return (
    <div className="pb-3 pt-2 text-sm">
      <p className="leading-relaxed text-ink-soft">
        {formatInteger(line.avgInputTokens)} input and{" "}
        {formatInteger(line.avgOutputTokens)} output tokens per request.{" "}
        {formatSharePct(line.repeatedPrefixShare)} repeated prompt,{" "}
        {formatSharePct(line.batchableShare)} can wait 24 hours.
      </p>
      <ol className="mt-3 divide-y divide-line">
        {optimization.steps.map((step) => (
          <li
            key={step.lever}
            className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 py-2.5"
          >
            <span className="font-medium">{LEVER_LABELS[step.lever]}</span>
            <span className="text-right tabular-nums">
              {formatUsd(step.savings)}
            </span>
            <span className="col-span-2 leading-relaxed text-ink-soft">
              {step.note}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function LineItem({ report }: { report: LineReport }) {
  const { line, currentModel, optimization, options } = report;
  const headingId = `line-result-${line.id}`;
  const split = [...optimization.selectedModels].sort(
    (a, b) => b.share - a.share,
  );

  return (
    <article aria-labelledby={headingId} className="border-t border-line py-7">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h3 id={headingId} className="break-words text-[15px] text-ink-soft">
            {line.label}, {formatInteger(line.requestsPerMonth)}{" "}
            {TASK_SHORT_LABELS[line.taskType]} requests on{" "}
            {currentModel.displayName}
          </h3>
          <p className="mt-1 text-xl font-semibold leading-snug tracking-tight">
            {report.recommendedChange}
          </p>
        </div>
        <p className="shrink-0 text-right tabular-nums">
          <span className="block text-xl font-semibold tracking-tight">
            {formatUsd(optimization.optimizedUsd)}
          </span>
          <span className="text-sm text-ink-soft">
            was {formatUsd(optimization.baselineUsd)}
          </span>
        </p>
      </div>

      {split.length > 1 ? (
        <div aria-hidden="true" className="mt-4 flex gap-0.5">
          {split.map((portion) => (
            <span
              key={portion.modelId}
              className={`h-2 rounded-[2px] ${
                portion.modelId === line.modelId ? "bg-ink" : "bg-save"
              }`}
              style={{ width: `${portion.share * 100}%` }}
            />
          ))}
        </div>
      ) : null}

      <p className="mt-3 max-w-prose text-[15px] leading-relaxed text-ink-soft">
        {report.reason}
      </p>

      <div className="mt-2">
        <details className="[&[open]>summary>svg]:rotate-180">
          <summary className={summaryClass}>
            Compare {options.length} {options.length === 1 ? "model" : "models"}
            <ChevronIcon />
          </summary>
          <ModelOptions report={report} />
        </details>
        <details className="[&[open]>summary>svg]:rotate-180">
          <summary className={summaryClass}>
            Show the calculation
            <ChevronIcon />
          </summary>
          <Calculation report={report} />
        </details>
      </div>
    </article>
  );
}

export default function LineBreakdown({ lines }: { lines: LineReport[] }) {
  return (
    <section aria-labelledby="changes-heading">
      <h2
        id="changes-heading"
        className="pb-5 text-2xl font-semibold tracking-tight"
      >
        What to change
      </h2>
      {lines.map((report) => (
        <LineItem key={report.line.id} report={report} />
      ))}
    </section>
  );
}
