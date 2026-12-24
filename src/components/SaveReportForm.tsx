"use client";

import { useState, type FormEvent } from "react";
import {
  MONTHLY_LLM_SPEND_BANDS,
  MONTHLY_LLM_SPEND_BAND_LABELS,
  isValidEmail,
  type MonthlyLlmSpendBand,
} from "@/lib/leads/schema";
import { submitLead } from "@/lib/leads/submit";
import type { WorkloadLine } from "@/lib/types";

const labelClass = "block text-sm font-semibold text-ink";
const fieldClass =
  "mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-ink placeholder:text-ink-soft";

/** Emails a permanent link to the report. Only shown once results are visible. */
export default function SaveReportForm({
  workload,
  reportId,
}: {
  workload: { lines: WorkloadLine[] };
  reportId?: string;
}) {
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState<MonthlyLlmSpendBand | "">("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState<{ emailSent: boolean } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!isValidEmail(trimmed)) {
      setError("Enter an email address like you@company.com.");
      return;
    }
    setError(null);
    setPending(true);
    const response = await submitLead({
      kind: "save_report",
      email: trimmed,
      company: company.trim() || undefined,
      role: role.trim() || undefined,
      monthlyLlmSpendBand: spendBand || undefined,
      reportId,
      workload: { lines: workload.lines },
    });
    setPending(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    setSaved({ emailSent: response.emailSent });
  }

  return (
    <section
      aria-labelledby="save-report-heading"
      className="rounded-3xl border border-line bg-card p-5 shadow-[6px_6px_0_var(--color-line)] sm:p-7"
    >
      <h2
        id="save-report-heading"
        className="font-display text-2xl font-bold text-forest-deep"
      >
        Email me this report
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
        We’ll send a link you can reopen or forward. The linked page shows the
        workload and savings, never your email or company.
      </p>

      {saved ? (
        <p
          role="status"
          className="mt-4 rounded-xl bg-mint px-3.5 py-2.5 text-sm font-medium text-leaf-dark"
        >
          {saved.emailSent
            ? "Report saved. Check your inbox for the link."
            : "Report saved, but we couldn’t send the email right now. Use “Create share link” above to keep a copy."}
        </p>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mt-4 max-w-2xl">
          <label htmlFor="save-report-email" className={labelClass}>
            Email address
          </label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <input
              id="save-report-email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@company.com"
              maxLength={254}
              value={email}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "save-report-error" : undefined}
              onChange={(event) => {
                setEmail(event.target.value);
                setError(null);
              }}
              className={fieldClass}
            />
            <button
              type="submit"
              disabled={pending}
              className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl bg-forest px-5 py-2.5 text-base font-bold text-white transition-colors hover:bg-forest-deep disabled:cursor-wait disabled:opacity-60"
            >
              {pending ? "Saving…" : "Email my report"}
            </button>
          </div>
          {error ? (
            <p
              id="save-report-error"
              role="alert"
              className="mt-2 text-sm font-medium text-danger"
            >
              {error}
            </p>
          ) : null}

          <details className="mt-3">
            <summary className="cursor-pointer py-2 text-sm font-semibold text-forest-deep">
              Add company details (optional)
            </summary>
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="save-report-company" className={labelClass}>
                  Company
                </label>
                <input
                  id="save-report-company"
                  type="text"
                  autoComplete="organization"
                  maxLength={120}
                  value={company}
                  onChange={(event) => setCompany(event.target.value)}
                  className={fieldClass}
                />
              </div>
              <div>
                <label htmlFor="save-report-role" className={labelClass}>
                  Role
                </label>
                <input
                  id="save-report-role"
                  type="text"
                  autoComplete="organization-title"
                  maxLength={100}
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  className={fieldClass}
                />
              </div>
              <div>
                <label htmlFor="save-report-spend" className={labelClass}>
                  Monthly LLM spend
                </label>
                <select
                  id="save-report-spend"
                  value={spendBand}
                  onChange={(event) =>
                    setSpendBand(event.target.value as MonthlyLlmSpendBand | "")
                  }
                  className={fieldClass}
                >
                  <option value="">Prefer not to say</option>
                  {MONTHLY_LLM_SPEND_BANDS.map((band) => (
                    <option key={band} value={band}>
                      {MONTHLY_LLM_SPEND_BAND_LABELS[band]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </details>
        </form>
      )}
    </section>
  );
}
