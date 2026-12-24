"use client";

import { useState, type FormEvent } from "react";
import { fieldLabel, inputClass, primaryButton } from "@/components/ui";
import {
  MONTHLY_LLM_SPEND_BANDS,
  MONTHLY_LLM_SPEND_BAND_LABELS,
  isValidEmail,
  type MonthlyLlmSpendBand,
} from "@/lib/leads/schema";
import { submitLead } from "@/lib/leads/submit";
import type { WorkloadLine } from "@/lib/types";

const optional = <span className="font-normal text-ink-soft">(optional)</span>;

/** Call request for workloads with large savings. */
export default function MeterlineForm({
  workload,
  reportId,
}: {
  workload: { lines: WorkloadLine[] };
  reportId?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ emailSent: boolean } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    const name = text("name");
    const email = text("email");
    if (!name) {
      setError("Enter your name so Meterline knows who to reply to.");
      return;
    }
    if (!isValidEmail(email)) {
      setError("Enter a work email like you@company.com.");
      return;
    }
    setError(null);
    setPending(true);
    const response = await submitLead({
      kind: "meterline",
      name,
      email,
      company: text("company") || undefined,
      role: text("role") || undefined,
      monthlyLlmSpendBand:
        (text("monthlyLlmSpendBand") as MonthlyLlmSpendBand) || undefined,
      message: text("message") || undefined,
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

  if (result) {
    return (
      <p role="status" className="rounded-xl bg-surface px-4 py-3 text-[15px]">
        Request sent.{" "}
        {result.emailSent
          ? "Check your inbox for a confirmation email."
          : "We couldn’t send a confirmation email right now, but your request is recorded."}
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="meterline-name" className={fieldLabel}>
            Name
          </label>
          <input
            id="meterline-name"
            name="name"
            type="text"
            required
            maxLength={100}
            autoComplete="name"
            className={inputClass(false, "mt-1.5")}
          />
        </div>
        <div>
          <label htmlFor="meterline-email" className={fieldLabel}>
            Work email
          </label>
          <input
            id="meterline-email"
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            className={inputClass(false, "mt-1.5")}
          />
        </div>
        <div>
          <label htmlFor="meterline-company" className={fieldLabel}>
            Company {optional}
          </label>
          <input
            id="meterline-company"
            name="company"
            type="text"
            maxLength={120}
            autoComplete="organization"
            className={inputClass(false, "mt-1.5")}
          />
        </div>
        <div>
          <label htmlFor="meterline-role" className={fieldLabel}>
            Role {optional}
          </label>
          <input
            id="meterline-role"
            name="role"
            type="text"
            maxLength={100}
            autoComplete="organization-title"
            className={inputClass(false, "mt-1.5")}
          />
        </div>
      </div>
      <div>
        <label htmlFor="meterline-spend-band" className={fieldLabel}>
          Monthly LLM spend {optional}
        </label>
        <select
          id="meterline-spend-band"
          name="monthlyLlmSpendBand"
          defaultValue=""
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
      <div>
        <label htmlFor="meterline-message" className={fieldLabel}>
          Message {optional}
        </label>
        <textarea
          id="meterline-message"
          name="message"
          rows={2}
          maxLength={1000}
          className={inputClass(false, "mt-1.5")}
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className={`${primaryButton} w-full`}
      >
        {pending ? "Sending" : "Send request"}
      </button>
      <p className="text-center text-sm text-ink-soft">
        We store these details and your workload to follow up.
      </p>
    </form>
  );
}
