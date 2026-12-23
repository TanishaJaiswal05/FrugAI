"use client";

import Link from "next/link";
import {
  useMemo,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import {
  MONTHLY_LLM_SPEND_BANDS,
  MONTHLY_LLM_SPEND_BAND_LABELS,
  isValidEmail,
  type MonthlyLlmSpendBand,
} from "@/lib/leads/schema";
import { MODELS } from "@/lib/pricing/models";
import type { WorkloadLine } from "@/lib/types";
import { validateDraft } from "@/lib/workload/form";
import {
  LEVER_LABELS,
  PROVIDER_LABELS,
  QUALITY_SHORT_LABELS,
  TASK_SHORT_LABELS,
  formatInteger,
  formatListPrice,
  formatSharePct,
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
  type LineReport,
  type SavingsBand,
} from "@/lib/workload/report";
import { loadStoredDraft } from "@/lib/workload/storage";

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

type LeadSubmitResult =
  | { ok: true; emailSent: boolean }
  | { ok: false; message: string };

async function postJson<T>(url: string, payload: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    if (!response.ok) {
      const message =
        typeof body === "object" &&
        body !== null &&
        typeof (body as { message?: unknown }).message === "string"
          ? (body as { message: string }).message
          : "Something went wrong. Please try again in a moment.";
      return { ok: false, message } as unknown as T;
    }
    return body as T;
  } finally {
    clearTimeout(timer);
  }
}

async function submitLead(payload: unknown): Promise<LeadSubmitResult> {
  try {
    const result = await postJson<
      { ok?: boolean; emailSent?: boolean; message?: string }
    >("/api/leads", payload);
    if (result && result.ok === true) {
      return { ok: true, emailSent: Boolean(result.emailSent) };
    }
    return {
      ok: false,
      message:
        result?.message ?? "Something went wrong. Please try again in a moment.",
    };
  } catch {
    return {
      ok: false,
      message:
        "We couldn't reach the server. Check your connection and try again.",
    };
  }
}

type LoadedState =
  | { status: "empty" }
  | { status: "invalid"; errorCount: number }
  | { status: "ready"; workload: { lines: WorkloadLine[] } };

function loadReportState(): LoadedState {
  const draft = loadStoredDraft();
  if (!draft) return { status: "empty" };
  const validation = validateDraft(draft);
  if (!validation.ok || !validation.workload) {
    const fieldErrors = Object.values(validation.errors).reduce(
      (count, lineErrors) => count + Object.keys(lineErrors).length,
      0,
    );
    return {
      status: "invalid",
      errorCount: fieldErrors + validation.formErrors.length,
    };
  }
  return { status: "ready", workload: validation.workload };
}

/**
 * Results read the saved workload only after hydration, so server markup and
 * the first client render match. Corrupted storage simply lands on the
 * friendly empty state.
 */
export default function ResultsView() {
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot,
  );
  if (!hydrated) return <ResultsLoading />;
  return <ResultsInner />;
}

function ResultsLoading() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <h1 className="font-display text-3xl font-bold text-forest-deep sm:text-4xl">
        Loading your estimate…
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

function ResultsInner() {
  const [loaded] = useState<LoadedState>(loadReportState);

  if (loaded.status === "empty") return <EmptyState />;
  if (loaded.status === "invalid") {
    return <InvalidState errorCount={loaded.errorCount} />;
  }
  return <ResultsReport workload={loaded.workload} />;
}

function EmptyState() {
  return (
    <section className="mx-auto max-w-2xl rounded-3xl border border-line bg-card p-6 text-center shadow-[6px_6px_0_var(--color-line)] sm:p-10">
      <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-leaf-dark">
        No workload yet
      </p>
      <h1 className="mt-3 font-display text-3xl font-bold text-forest-deep sm:text-4xl">
        Tell us what you run first.
      </h1>
      <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-ink-soft">
        Your results live in this browser’s local storage, and there’s nothing
        saved here yet. It takes about a minute to enter one workload line — or
        load a ready-made example.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-forest px-6 py-3 text-base font-bold text-white transition-colors hover:bg-forest-deep"
      >
        Build my workload
        <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}

function InvalidState({ errorCount }: { errorCount: number }) {
  return (
    <section className="mx-auto max-w-2xl rounded-3xl border border-line bg-card p-6 shadow-[6px_6px_0_var(--color-line)] sm:p-10">
      <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-amber-ink">
        Saved workload needs a fix
      </p>
      <h1 className="mt-3 font-display text-3xl font-bold text-forest-deep sm:text-4xl">
        We didn’t calculate from partial data.
      </h1>
      <p className="mt-3 text-base leading-relaxed text-ink-soft">
        The saved workload has {errorCount}{" "}
        {errorCount === 1 ? "field that needs" : "fields that need"} attention.
        Open the form, finish those inputs, and calculate again.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-forest px-6 py-3 text-base font-bold text-white transition-colors hover:bg-forest-deep"
      >
        Fix it on the form
        <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}

function ResultsReport({ workload }: { workload: { lines: WorkloadLine[] } }) {
  const [reportId, setReportId] = useState<string | null>(null);
  const report = useMemo(() => buildWorkloadReport(workload), [workload]);
  const assumptions = useMemo(() => assumptionLines(), []);
  const { optimization, lines } = report;
  const band = savingsBand(
    optimization.baselineMonthlyUsd,
    optimization.totalSavingsUsd,
  );
  const annualUsd = annualSavingsUsd(optimization.totalSavingsUsd);
  const savingsPct = Math.round(optimization.savingsPct * 100);
  const chartText = leverChartText(optimization.levers, optimization.totalSavingsUsd);
  const maxLeverSaving = Math.max(
    ...optimization.levers.map((lever) => lever.savingsUsd),
    0,
  );
  const committedSavings =
    optimization.levers.find((lever) => lever.lever === "committed")
      ?.savingsUsd ?? 0;
  const smallOrEfficient =
    band === "no_spend" || band === "already_efficient" || band === "small";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-leaf-dark">
            Your estimate · saved in this browser
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            {lines.length} workload {lines.length === 1 ? "line" : "lines"} ·{" "}
            {MODELS.length} models compared · deterministic engine
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl border border-forest/30 bg-card px-4 py-2.5 text-sm font-bold text-forest-deep transition-colors hover:bg-mint sm:self-auto"
        >
          <span aria-hidden="true">←</span>
          Edit workload
        </Link>
      </div>

      <section
        aria-labelledby="headline-heading"
        className="on-dark rounded-3xl bg-forest-deep p-5 text-white shadow-[8px_8px_0_var(--color-lime)] sm:p-8"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-lime">
              Your monthly bill, re-priced
            </p>
            <h1
              id="headline-heading"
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

      <ShareReportPanel
        workload={workload}
        onReportCreated={(id) => setReportId(id)}
      />

      {optimization.showMeterlineCta ? (
        <MeterlineCta
          monthlySavingsUsd={optimization.totalSavingsUsd}
          annualUsd={annualUsd}
          committedSavingsUsd={committedSavings}
          workload={workload}
          reportId={reportId ?? undefined}
        />
      ) : null}

      {smallOrEfficient ? (
        <HonestyNotice
          band={band}
          baselineUsd={optimization.baselineMonthlyUsd}
          totalSavingsUsd={optimization.totalSavingsUsd}
          annualUsd={annualUsd}
          workload={workload}
          reportId={reportId ?? undefined}
        />
      ) : null}

      <section
        aria-labelledby="levers-heading"
        className="rounded-3xl border border-line bg-card p-5 shadow-[6px_6px_0_var(--color-line)] sm:p-7"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-leaf-dark">
              Where the savings come from
            </p>
            <h2
              id="levers-heading"
              className="mt-1 font-display text-2xl font-bold text-forest-deep sm:text-3xl"
            >
              Five levers, counted once each
            </h2>
          </div>
          <p className="text-sm text-ink-soft">
            Marginal monthly saving at each step
          </p>
        </div>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-soft">
          Each lever acts on the bill the previous one left behind, so these
          bars add up exactly to your total savings — nothing is
          double-counted. A lever worth less than $0.01/month is skipped.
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

        {optimization.notes.length > 0 ? (
          <ul className="mt-4 space-y-1.5 text-sm leading-relaxed text-ink-soft">
            {optimization.notes.map((note) => (
              <li key={note} className="flex gap-2">
                <span aria-hidden="true" className="text-leaf-dark">
                  •
                </span>
                <span>{note}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section aria-labelledby="lines-heading" className="space-y-5">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-leaf-dark">
            Line by line
          </p>
          <h2
            id="lines-heading"
            className="mt-1 font-display text-2xl font-bold text-forest-deep sm:text-3xl"
          >
            What changes, why, and the runner-up models
          </h2>
        </div>
        {lines.map((lineReport, index) => (
          <LineResultCard
            key={lineReport.line.id}
            lineReport={lineReport}
            index={index}
          />
        ))}
      </section>

      <section
        aria-labelledby="assumptions-heading"
        className="rounded-3xl border border-line bg-card p-5 sm:p-7"
      >
        <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-leaf-dark">
          Read the fine print
        </p>
        <h2
          id="assumptions-heading"
          className="mt-1 font-display text-2xl font-bold text-forest-deep sm:text-3xl"
        >
          Assumptions behind these numbers
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-soft">
          FrugAI is an estimate, not a provider quote. Prices, quality tiers and
          assumptions live in the repo; change them and the maths changes with
          them.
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
            Volumes or models changed? Edit the workload and calculate again.
          </p>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-forest/30 bg-card px-4 py-2.5 text-sm font-bold text-forest-deep transition-colors hover:bg-mint"
          >
            <span aria-hidden="true">←</span>
            Edit workload
          </Link>
        </div>
      </section>
    </div>
  );
}

function ShareReportPanel({
  workload,
  onReportCreated,
}: {
  workload: { lines: WorkloadLine[] };
  onReportCreated: (id: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [share, setShare] = useState<{ path: string; url: string } | null>(
    null,
  );
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  async function handleCreate() {
    setPending(true);
    setError(null);
    setCopied(false);
    setCopyError(null);
    try {
      const result = await postJson<{
        ok?: boolean;
        id?: string;
        path?: string;
        message?: string;
      }>("/api/reports", { workload: { lines: workload.lines } });
      if (!result || result.ok !== true || !result.path || !result.id) {
        setError(
          result?.message ??
            "We couldn't create the share link just now. Please try again.",
        );
        return;
      }
      const url = new URL(result.path, window.location.origin).toString();
      setShare({ path: result.path, url });
      onReportCreated(result.id);
    } catch {
      setError(
        "We couldn't reach the server. Check your connection and try again.",
      );
    } finally {
      setPending(false);
    }
  }

  async function handleCopy() {
    if (!share) return;
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(share.url);
      setCopied(true);
    } catch {
      setCopied(false);
      setCopyError("Copy didn't work — select the link and copy it manually.");
    }
  }

  return (
    <section
      aria-labelledby="share-heading"
      className="rounded-3xl border border-line bg-card p-5 shadow-[6px_6px_0_var(--color-line)] sm:p-7"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-leaf-dark">
            Share
          </p>
          <h2
            id="share-heading"
            className="mt-1 font-display text-2xl font-bold text-forest-deep"
          >
            Send this estimate as a read-only link
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            We store only the workload lines — never your email, name or
            company. Anyone with the link can view the estimate; the numbers
            are recalculated from current list prices.
          </p>
        </div>
        {!share ? (
          <button
            type="button"
            onClick={handleCreate}
            disabled={pending}
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-base font-bold text-white transition-colors hover:bg-forest-deep disabled:cursor-wait disabled:opacity-60"
          >
            {pending ? "Creating…" : "Create share link"}
            {!pending ? <span aria-hidden="true">→</span> : null}
          </button>
        ) : null}
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-danger/30 bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger"
        >
          {error}
        </p>
      ) : null}

      {share ? (
        <div className="mt-4 rounded-2xl border border-leaf/30 bg-mint/50 p-4">
          <label
            htmlFor="share-report-url"
            className="block text-sm font-semibold text-forest-deep"
          >
            Shareable report link
          </label>
          <div className="mt-1.5 flex flex-col gap-3 sm:flex-row">
            <input
              id="share-report-url"
              type="url"
              readOnly
              value={share.url}
              onFocus={(event) => event.currentTarget.select()}
              className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3.5 py-2.5 font-mono text-sm text-ink"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-forest px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-forest-deep sm:flex-none"
              >
                {copied ? "Copied" : "Copy link"}
              </button>
              <Link
                href={share.path}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-forest/30 bg-card px-4 py-2.5 text-sm font-bold text-forest-deep transition-colors hover:bg-mint sm:flex-none"
              >
                Open report
              </Link>
            </div>
          </div>
          <p role="status" className="mt-2 text-sm text-leaf-dark">
            {copied ? "Link copied to your clipboard." : ""}
          </p>
          {copyError ? (
            <p className="mt-2 text-sm font-medium text-danger">{copyError}</p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function MeterlineCta({
  monthlySavingsUsd,
  annualUsd,
  committedSavingsUsd,
  workload,
  reportId,
}: {
  monthlySavingsUsd: number;
  annualUsd: number;
  committedSavingsUsd: number;
  workload: { lines: WorkloadLine[] };
  reportId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState<MonthlyLlmSpendBand | "">("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ emailSent: boolean } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName) {
      setError("Enter your name so Meterline knows who to reply to.");
      return;
    }
    if (!isValidEmail(trimmedEmail)) {
      setError("Enter a work email like you@company.com.");
      return;
    }
    setError(null);
    setPending(true);
    const response = await submitLead({
      kind: "meterline",
      name: trimmedName,
      email: trimmedEmail,
      company: company.trim() || undefined,
      role: role.trim() || undefined,
      monthlyLlmSpendBand: spendBand || undefined,
      message: message.trim() || undefined,
      reportId,
      workload: { lines: workload.lines },
    });
    setPending(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setResult({ emailSent: response.emailSent });
  }

  return (
    <section
      aria-labelledby="meterline-heading"
      className="rounded-3xl border-2 border-forest-deep bg-lime p-5 text-forest-deep shadow-[6px_6px_0_var(--color-forest-deep)] sm:p-7"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.16em]">
            Meterline · committed capacity
          </p>
          <h2
            id="meterline-heading"
            className="mt-1.5 max-w-3xl font-display text-2xl font-bold sm:text-3xl"
          >
            {formatUsd(monthlySavingsUsd)}/month in savings clears the $1,000
            bar for a committed-capacity conversation.
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-forest-deep">
            The committed-capacity lever is modelled at 20% off the bill left
            after the other levers — {formatUsd(committedSavingsUsd)}/month
            here, as an assumption rather than a quote. Together with the other
            levers that is about {formatUsd(annualUsd)}/year.
          </p>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-forest-deep">
            No account needed. Share your details and Meterline can follow up
            about this workload.
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
          {!open && !result ? (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-forest-deep px-6 py-3 text-base font-bold text-white transition-colors hover:bg-forest"
            >
              Talk to Meterline
              <span aria-hidden="true">→</span>
            </button>
          ) : null}
          {result ? (
            <p
              role="status"
              className="max-w-xs rounded-lg bg-forest-deep px-3 py-2 text-xs font-medium leading-relaxed text-white lg:text-right"
            >
              Request saved.{" "}
              {result.emailSent
                ? "Check your inbox for a confirmation email."
                : "We couldn’t send a confirmation email right now, but your request is recorded."}
            </p>
          ) : null}
        </div>
      </div>

      {open && !result ? (
        <form onSubmit={handleSubmit} noValidate className="mt-5 max-w-2xl">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="meterline-name"
                className="block text-sm font-semibold text-forest-deep"
              >
                Your name
              </label>
              <input
                id="meterline-name"
                name="name"
                type="text"
                required
                maxLength={100}
                autoComplete="name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  if (error) setError(null);
                }}
                className="mt-1.5 w-full rounded-xl border border-forest-deep/25 bg-white px-3.5 py-2.5 text-base text-ink placeholder:text-ink-soft"
              />
            </div>
            <div>
              <label
                htmlFor="meterline-email"
                className="block text-sm font-semibold text-forest-deep"
              >
                Work email
              </label>
              <input
                id="meterline-email"
                name="email"
                type="email"
                required
                maxLength={254}
                inputMode="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError(null);
                }}
                className="mt-1.5 w-full rounded-xl border border-forest-deep/25 bg-white px-3.5 py-2.5 text-base text-ink placeholder:text-ink-soft"
              />
            </div>
            <div>
              <label
                htmlFor="meterline-company"
                className="block text-sm font-semibold text-forest-deep"
              >
                Company <span className="font-normal">(optional)</span>
              </label>
              <input
                id="meterline-company"
                name="company"
                type="text"
                maxLength={120}
                autoComplete="organization"
                value={company}
                onChange={(event) => setCompany(event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-forest-deep/25 bg-white px-3.5 py-2.5 text-base text-ink placeholder:text-ink-soft"
              />
            </div>
            <div>
              <label
                htmlFor="meterline-role"
                className="block text-sm font-semibold text-forest-deep"
              >
                Role <span className="font-normal">(optional)</span>
              </label>
              <input
                id="meterline-role"
                name="role"
                type="text"
                maxLength={100}
                autoComplete="organization-title"
                placeholder="e.g. Engineering lead"
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-forest-deep/25 bg-white px-3.5 py-2.5 text-base text-ink placeholder:text-ink-soft"
              />
            </div>
            <div>
              <label
                htmlFor="meterline-spend-band"
                className="block text-sm font-semibold text-forest-deep"
              >
                Monthly LLM spend{" "}
                <span className="font-normal">(optional)</span>
              </label>
              <select
                id="meterline-spend-band"
                name="monthlyLlmSpendBand"
                value={spendBand}
                onChange={(event) =>
                  setSpendBand(event.target.value as MonthlyLlmSpendBand | "")
                }
                className="mt-1.5 w-full rounded-xl border border-forest-deep/25 bg-white px-3.5 py-2.5 text-base text-ink"
              >
                <option value="">Prefer not to say</option>
                {MONTHLY_LLM_SPEND_BANDS.map((band) => (
                  <option key={band} value={band}>
                    {MONTHLY_LLM_SPEND_BAND_LABELS[band]}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="meterline-message"
                className="block text-sm font-semibold text-forest-deep"
              >
                Anything Meterline should know?{" "}
                <span className="font-normal">(optional)</span>
              </label>
              <textarea
                id="meterline-message"
                name="message"
                rows={3}
                maxLength={1000}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-forest-deep/25 bg-white px-3.5 py-2.5 text-base text-ink placeholder:text-ink-soft"
              />
            </div>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-forest-deep">
            We store your name, email, company, role, monthly LLM spend band,
            note and workload lines to follow up on this request.
          </p>
          {error ? (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-danger/30 bg-danger-bg px-3.5 py-2.5 text-sm font-medium text-danger"
            >
              {error}
            </p>
          ) : null}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-forest-deep px-6 py-3 text-base font-bold text-white transition-colors hover:bg-forest disabled:cursor-wait disabled:opacity-60"
            >
              {pending ? "Sending…" : "Send request"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
              disabled={pending}
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-forest-deep/30 bg-transparent px-5 py-3 text-base font-bold text-forest-deep transition-colors hover:bg-mint disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}

function HonestyNotice({
  band,
  baselineUsd,
  totalSavingsUsd,
  annualUsd,
  workload,
  reportId,
}: {
  band: SavingsBand;
  baselineUsd: number;
  totalSavingsUsd: number;
  annualUsd: number;
  workload: { lines: WorkloadLine[] };
  reportId?: string;
}) {
  let title: string;
  let body: string;

  if (band === "already_efficient") {
    title = "You’re already efficient. We won’t invent a saving.";
    body = `The modelled saving is ${formatUsd(totalSavingsUsd)}/month (${formatUsd(annualUsd)}/year) — under $1, too small to act on. Stay on your current stack unless a change below is genuinely free to try.`;
  } else if (band === "small") {
    title = `Real but small: ${formatUsd(totalSavingsUsd)}/month, under $50.`;
    body = `That’s about ${formatUsd(annualUsd)}/year. It may justify a low-effort tweak below, but not a big migration — so we’re not going to dress it up as one.`;
  } else if (baselineUsd <= 0) {
    title = "Nothing to optimize yet: there’s no monthly bill.";
    body =
      "Add requests and token volumes on the form and FrugAI will price this workload. A $0.00 bill has no modelled saving to report.";
  } else {
    title = `Small savings: ${formatUsd(totalSavingsUsd)}/month, under $50.`;
    body = `That’s about ${formatUsd(annualUsd)}/year. It’s under our $50/month action threshold, so treat it as a small optimisation rather than a re-platforming story.`;
  }

  return (
    <section
      aria-labelledby="honest-heading"
      className="rounded-3xl border border-amber/70 bg-amber-bg p-5 sm:p-7"
    >
      <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-amber-ink">
        Straight answer
      </p>
      <h2
        id="honest-heading"
        className="mt-1.5 font-display text-2xl font-bold text-ink sm:text-3xl"
      >
        {title}
      </h2>
      <p className="mt-3 max-w-3xl text-base leading-relaxed text-ink">
        {body}
      </p>
      <div className="mt-5">
        <PriceDropSignup workload={workload} reportId={reportId} />
      </div>
    </section>
  );
}

function PriceDropSignup({
  workload,
  reportId,
}: {
  workload: { lines: WorkloadLine[] };
  reportId?: string;
}) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState<{ emailSent: boolean } | null>(
    null,
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!isValidEmail(trimmed)) {
      setError("Enter an email address like you@company.com.");
      setSubmitted(null);
      return;
    }
    setError(null);
    setPending(true);
    const response = await submitLead({
      kind: "price_drop",
      email: trimmed,
      reportId,
      workload: { lines: workload.lines },
    });
    setPending(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setSubmitted({ emailSent: response.emailSent });
  }

  return (
    <div className="rounded-2xl border border-line bg-card p-5 shadow-[4px_4px_0_var(--color-line)]">
      <h3 className="font-display text-xl font-bold text-forest-deep">
        Save this workload for a price-drop check
      </h3>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-soft">
        We store your email and these workload lines so we can follow up if a
        cheaper qualifying model or price cut appears. Automated alerts are not
        live yet — you’ll get one confirmation email for this saved request.
      </p>
      <form onSubmit={handleSubmit} noValidate className="mt-4">
        <label
          htmlFor="price-drop-email"
          className="block text-sm font-semibold text-ink"
        >
          Email address
        </label>
        <div className="mt-1.5 flex flex-col gap-3 sm:flex-row">
          <input
            id="price-drop-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@company.com"
            maxLength={254}
            value={email}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "price-drop-email-error" : undefined}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError(null);
              if (submitted) setSubmitted(null);
            }}
            className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-base text-ink placeholder:text-ink-soft ${
              error ? "border-danger bg-danger-bg/50" : "border-line"
            }`}
          />
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl bg-forest px-5 py-2.5 text-base font-bold text-white transition-colors hover:bg-forest-deep disabled:cursor-wait disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save request"}
          </button>
        </div>
        {error ? (
          <p
            id="price-drop-email-error"
            role="alert"
            className="mt-2 text-sm font-medium text-danger"
          >
            {error}
          </p>
        ) : null}
        {submitted ? (
          <p
            role="status"
            className="mt-3 rounded-xl bg-mint px-3.5 py-2.5 text-sm font-medium text-leaf-dark"
          >
            {submitted.emailSent
              ? "Request saved. Check your inbox for a confirmation email."
              : "Request saved. We couldn’t send a confirmation email right now, but your request is recorded."}
          </p>
        ) : null}
      </form>
    </div>
  );
}

function LineResultCard({
  lineReport,
  index,
}: {
  lineReport: LineReport;
  index: number;
}) {
  const { line, currentModel, optimization, options, recommendedChange, reason } =
    lineReport;
  const currentOption = options.find((option) => option.isCurrent);
  const lineAnnualSavings = annualSavingsUsd(optimization.savingsUsd);
  const lineHeadingId = `line-result-heading-${line.id}`;

  return (
    <article
      aria-labelledby={lineHeadingId}
      className="rounded-3xl border border-line bg-card p-5 shadow-[6px_6px_0_var(--color-line)] sm:p-7"
    >
      <div className="flex flex-col gap-3 border-b border-line/80 pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-forest font-mono text-sm font-bold text-lime"
          >
            {String(index + 1).padStart(2, "0")}
          </span>
          <div className="min-w-0">
            <h3
              id={lineHeadingId}
              className="break-words font-display text-2xl font-bold text-forest-deep"
            >
              {line.label}
            </h3>
            <p className="mt-1 text-sm text-ink-soft">
              {currentModel.displayName} ·{" "}
              {PROVIDER_LABELS[currentModel.provider]}
            </p>
          </div>
        </div>
        <ul
          aria-label="Line inputs"
          className="flex flex-wrap gap-1.5 text-xs font-semibold text-ink-soft"
        >
          <li className="rounded-full border border-line bg-paper px-2.5 py-1">
            {TASK_SHORT_LABELS[line.taskType]}
          </li>
          <li className="rounded-full border border-line bg-paper px-2.5 py-1">
            Quality bar: {QUALITY_SHORT_LABELS[line.quality]}
          </li>
          <li className="rounded-full border border-line bg-paper px-2.5 py-1">
            {formatInteger(line.requestsPerMonth)} requests/mo
          </li>
          <li className="rounded-full border border-line bg-paper px-2.5 py-1">
            {formatInteger(line.avgInputTokens)} in /{" "}
            {formatInteger(line.avgOutputTokens)} out tokens
          </li>
          <li className="rounded-full border border-line bg-paper px-2.5 py-1">
            Prefix {formatSharePct(line.repeatedPrefixShare)}
          </li>
          <li className="rounded-full border border-line bg-paper px-2.5 py-1">
            Batchable {formatSharePct(line.batchableShare)}
          </li>
        </ul>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1.25fr_0.75fr]">
        <div className="rounded-2xl border border-line bg-paper/50 p-4">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">
            Current setup
          </p>
          <p className="mt-1.5 font-bold text-ink">{currentModel.displayName}</p>
          <p className="mt-1 text-sm text-ink-soft">
            {formatListPrice(currentModel)}
          </p>
          <p className="mt-3 font-display text-2xl font-bold tabular-nums text-ink">
            {formatUsd(optimization.baselineUsd)}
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
            {recommendedChange}
          </p>
          <p className="mt-3 font-display text-2xl font-bold tabular-nums text-leaf-dark">
            {formatUsd(optimization.optimizedUsd)}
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
            {formatUsd(optimization.savingsUsd)}
            <span className="font-sans text-xs font-medium text-ink-soft">
              /mo
            </span>
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            {formatUsd(lineAnnualSavings)}/year
          </p>
        </div>
      </div>

      <p className="mt-4 rounded-2xl border border-leaf/25 bg-mint/50 px-4 py-3 text-sm leading-relaxed text-ink">
        <span className="font-bold text-forest-deep">Why: </span>
        {reason}
      </p>

      <details className="group mt-4 rounded-2xl border border-line bg-paper/50">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-bold text-ink hover:bg-paper-deep/60 [&::-webkit-details-marker]:hidden">
          <span>Lever-by-lever notes for this line</span>
          <span
            aria-hidden="true"
            className="font-mono text-xs font-semibold text-ink-soft group-open:hidden"
          >
            Show +
          </span>
          <span
            aria-hidden="true"
            className="hidden font-mono text-xs font-semibold text-ink-soft group-open:inline"
          >
            Hide −
          </span>
        </summary>
        <ol className="space-y-3 border-t border-line px-4 py-4 text-sm">
          {optimization.steps.map((step) => (
            <li
              key={step.lever}
              className="grid gap-1 sm:grid-cols-[9.5rem_minmax(0,1fr)_6rem] sm:items-baseline sm:gap-4"
            >
              <span className="font-bold text-ink">
                {LEVER_LABELS[step.lever]}
              </span>
              <span className="leading-relaxed text-ink-soft">{step.note}</span>
              <span className="font-mono font-semibold tabular-nums text-ink sm:text-right">
                {formatUsd(step.savings)}
              </span>
            </li>
          ))}
        </ol>
      </details>

      <div className="mt-6">
        <h4 className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-ink-soft">
          Top {options.length} model options for this line
        </h4>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-soft">
          Monthly cost on this line after caching and batch on that model’s own
          prices (no routing or committed discount). List rates are USD per 1M
          tokens.
        </p>
        <ul className="mt-4 grid gap-4 lg:grid-cols-3">
          {options.map((option) => {
            const model = MODELS.find((item) => item.id === option.modelId);
            const tradeoff = describeTradeoff(option, line, currentOption);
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
                {model ? (
                  <p className="mt-1 text-xs text-ink-soft">
                    List: {formatListPrice(model)}
                  </p>
                ) : null}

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
  );
}
