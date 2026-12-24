"use client";

import Link from "next/link";
import {
  Assumptions,
  LeverChart,
  LineBreakdown,
  SavingsHeadline,
} from "@/components/ReportSections";
import SaveReportForm from "@/components/SaveReportForm";
import ShareButtons from "@/components/ShareButtons";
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
import { postJson, submitLead } from "@/lib/leads/submit";
import type { WorkloadOptimization } from "@/lib/engine";
import type { WorkloadLine } from "@/lib/types";
import { validateDraft } from "@/lib/workload/form";
import { formatUsd, formatUsdHeadline } from "@/lib/workload/labels";
import {
  buildWorkloadReport,
  savingsBand,
  type SavingsBand,
} from "@/lib/workload/report";
import { loadStoredDraft } from "@/lib/workload/storage";

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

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
        className="min-h-[24rem] rounded-2xl border border-line bg-card p-6"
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
    <section className="mx-auto max-w-2xl rounded-2xl border border-line bg-card p-6 text-center sm:p-10">
      <h1 className="font-display text-3xl font-bold text-forest-deep sm:text-4xl">
        No workload yet
      </h1>
      <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-ink-soft">
        Describe what you run, or load an example, to see your savings.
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
    <section className="mx-auto max-w-2xl rounded-2xl border border-line bg-card p-6 sm:p-10">
      <h1 className="font-display text-3xl font-bold text-forest-deep sm:text-4xl">
        Your workload needs a quick fix
      </h1>
      <p className="mt-3 text-base leading-relaxed text-ink-soft">
        {errorCount} {errorCount === 1 ? "field needs" : "fields need"}{" "}
        attention before we can calculate.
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
  const [reportId, setReportId] = useState<string | undefined>(undefined);
  const { optimization, lines } = useMemo(
    () => buildWorkloadReport(workload),
    [workload],
  );
  const band = savingsBand(
    optimization.baselineMonthlyUsd,
    optimization.totalSavingsUsd,
  );
  const worthSaving = band === "material" || band === "large";

  return (
    <div className="space-y-6">
      <Link
        href="/#workload"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-leaf-dark hover:underline"
      >
        <span aria-hidden="true">←</span>
        Edit workload
      </Link>

      <SavingsHeadline optimization={optimization}>
        {worthSaving ? (
          <a
            href="#save-report-heading"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-lime px-6 py-3 text-base font-bold text-forest-deep transition-colors hover:bg-white"
          >
            Email me this report
          </a>
        ) : null}
        <a
          href="#share-heading"
          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/30 px-6 py-3 text-base font-bold text-white transition-colors hover:bg-white/10"
        >
          Share
        </a>
      </SavingsHeadline>

      {optimization.showMeterlineCta ? (
        <MeterlineCta
          monthlySavingsUsd={optimization.totalSavingsUsd}
          workload={workload}
          reportId={reportId}
        />
      ) : null}

      {!worthSaving ? (
        <HonestyNotice
          band={band}
          totalSavingsUsd={optimization.totalSavingsUsd}
          workload={workload}
          reportId={reportId}
        />
      ) : null}

      <LeverChart optimization={optimization} />
      <LineBreakdown lines={lines} />

      <div
        className={`grid items-start gap-6 ${worthSaving ? "lg:grid-cols-2" : ""}`}
      >
        {worthSaving ? (
          <SaveReportForm workload={workload} reportId={reportId} />
        ) : null}
        <ShareReportPanel
          workload={workload}
          optimization={optimization}
          onReportCreated={setReportId}
        />
      </div>

      <Assumptions />
    </div>
  );
}

function ShareReportPanel({
  workload,
  optimization,
  onReportCreated,
}: {
  workload: { lines: WorkloadLine[] };
  optimization: WorkloadOptimization;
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
      className="rounded-2xl border border-line bg-card p-5 sm:p-8"
    >
      <div>
        <h2
          id="share-heading"
          className="scroll-mt-6 font-display text-2xl font-bold text-forest-deep"
        >
          Share it
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          Anyone with the link sees the workload and savings, never your
          contact details.
        </p>
        {!share ? (
          <button
            type="button"
            onClick={handleCreate}
            disabled={pending}
            className="mt-4 inline-flex min-h-12 items-center justify-center rounded-xl bg-forest px-5 py-2.5 text-base font-bold text-white transition-colors hover:bg-forest-deep disabled:cursor-wait disabled:opacity-60"
          >
            {pending ? "Creating…" : "Create share link"}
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
        <div className="mt-4">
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
          <ShareButtons url={share.url} optimization={optimization} />
        </div>
      ) : null}
    </section>
  );
}

function MeterlineCta({
  monthlySavingsUsd,
  workload,
  reportId,
}: {
  monthlySavingsUsd: number;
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
      className="rounded-2xl bg-lime p-6 text-forest-deep sm:p-8"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2
            id="meterline-heading"
            className="font-display text-2xl font-bold sm:text-3xl"
          >
            Want help capturing this{" "}
            {formatUsdHeadline(monthlySavingsUsd)}/month?
          </h2>
          <p className="mt-1 max-w-xl">
            Meterline routes requests to the cheapest capable model and sells
            committed capacity, which we assume is 20% off list price.
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
          {!open && !result ? (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-forest-deep px-6 py-3 text-base font-bold text-white transition-colors hover:bg-forest"
            >
              Book a call with Meterline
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
            We store these details and your workload to follow up.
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
  totalSavingsUsd,
  workload,
  reportId,
}: {
  band: SavingsBand;
  totalSavingsUsd: number;
  workload: { lines: WorkloadLine[] };
  reportId?: string;
}) {
  const copy =
    band === "no_spend"
      ? {
          title: "There’s no monthly bill yet",
          body: "Add requests and token counts to price this workload.",
        }
      : band === "already_efficient"
        ? {
            title: "You’re already efficient",
            body: "We found less than $1/month to save. Stay on your current setup.",
          }
        : {
            title: `Real but small: ${formatUsd(totalSavingsUsd)}/month`,
            body: "Worth a quick tweak, not a migration.",
          };

  return (
    <section
      aria-labelledby="honest-heading"
      className="grid items-center gap-6 rounded-2xl bg-amber-bg p-6 sm:p-8 lg:grid-cols-2"
    >
      <div>
        <h2
          id="honest-heading"
          className="font-display text-2xl font-bold text-ink"
        >
          {copy.title}
        </h2>
        <p className="mt-1 text-ink">{copy.body}</p>
      </div>
      <PriceDropSignup workload={workload} reportId={reportId} />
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
    <div>
      <form onSubmit={handleSubmit} noValidate>
        <label
          htmlFor="price-drop-email"
          className="block text-sm font-semibold text-ink"
        >
          Tell me when prices drop for my stack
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
            {pending ? "Saving…" : "Notify me"}
          </button>
        </div>
        <p className="mt-2 text-xs text-ink-soft">
          Automatic alerts aren’t live yet. We save your request and send one
          confirmation.
        </p>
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
