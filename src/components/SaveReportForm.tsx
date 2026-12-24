"use client";

import { useState, type FormEvent } from "react";
import { ChevronIcon } from "@/components/icons";
import { fieldLabel, inputClass, primaryButton } from "@/components/ui";
import {
  MONTHLY_LLM_SPEND_BANDS,
  MONTHLY_LLM_SPEND_BAND_LABELS,
  isValidEmail,
  type MonthlyLlmSpendBand,
} from "@/lib/leads/schema";
import { submitLead } from "@/lib/leads/submit";
import type { WorkloadLine } from "@/lib/types";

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

  if (saved) {
    return (
      <p role="status" className="rounded-xl bg-surface px-4 py-3 text-[15px]">
        {saved.emailSent
          ? "Report saved. Check your inbox for the link."
          : "Report saved, but we couldn’t send the email right now. Use Share to keep a copy."}
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label htmlFor="save-report-email" className={fieldLabel}>
        Email address
      </label>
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
        className={inputClass(!!error, "mt-1.5")}
      />
      {error ? (
        <p
          id="save-report-error"
          role="alert"
          className="mt-2 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}

      <details className="my-2 [&[open]>summary>svg]:rotate-180">
        <summary className="inline-flex min-h-11 items-center gap-1.5 text-[15px] text-ink-soft hover:text-ink">
          Add company details
          <ChevronIcon />
        </summary>
        <div className="grid gap-4 pb-4 pt-1 sm:grid-cols-2">
          <div>
            <label htmlFor="save-report-company" className={fieldLabel}>
              Company
            </label>
            <input
              id="save-report-company"
              type="text"
              autoComplete="organization"
              maxLength={120}
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              className={inputClass(false, "mt-1.5")}
            />
          </div>
          <div>
            <label htmlFor="save-report-role" className={fieldLabel}>
              Role
            </label>
            <input
              id="save-report-role"
              type="text"
              autoComplete="organization-title"
              maxLength={100}
              value={role}
              onChange={(event) => setRole(event.target.value)}
              className={inputClass(false, "mt-1.5")}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="save-report-spend" className={fieldLabel}>
              Monthly LLM spend
            </label>
            <select
              id="save-report-spend"
              value={spendBand}
              onChange={(event) =>
                setSpendBand(event.target.value as MonthlyLlmSpendBand | "")
              }
              className={inputClass(false, "select mt-1.5")}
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

      <button
        type="submit"
        disabled={pending}
        className={`${primaryButton} w-full`}
      >
        {pending ? "Sending" : "Email my report"}
      </button>
    </form>
  );
}
