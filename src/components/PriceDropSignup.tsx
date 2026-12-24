"use client";

import { useState, type FormEvent } from "react";
import { inputClass, primaryButton } from "@/components/ui";
import { isValidEmail } from "@/lib/leads/schema";
import { submitLead } from "@/lib/leads/submit";
import type { WorkloadLine } from "@/lib/types";

/** Shown instead of the report email when there is little to save today. */
export default function PriceDropSignup({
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
    <section
      aria-labelledby="price-drop-heading"
      className="rounded-2xl bg-surface p-5 sm:p-6"
    >
      <h2
        id="price-drop-heading"
        className="text-lg font-semibold tracking-tight"
      >
        Tell me when prices drop for my stack
      </h2>
      <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">
        We save your request and send one confirmation. Automatic alerts aren’t
        live yet.
      </p>
      {submitted ? (
        <p role="status" className="mt-4 text-[15px] font-medium">
          {submitted.emailSent
            ? "Request saved. Check your inbox for a confirmation email."
            : "Request saved. We couldn’t send a confirmation email right now, but your request is recorded."}
        </p>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="email"
            aria-label="Email address"
            autoComplete="email"
            placeholder="you@company.com"
            maxLength={254}
            value={email}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "price-drop-error" : undefined}
            onChange={(event) => {
              setEmail(event.target.value);
              setError(null);
            }}
            className={inputClass(!!error)}
          />
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending ? "Saving" : "Save request"}
          </button>
        </form>
      )}
      {error ? (
        <p id="price-drop-error" role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </section>
  );
}
