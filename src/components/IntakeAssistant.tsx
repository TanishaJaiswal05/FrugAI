"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { LIMITS } from "@/lib/guards/limits";
import {
  INFERRED_EXPLANATIONS,
  REVIEW_FIELD_LABELS,
  fillTypicalValues,
  missingReviewFields,
  reviewFieldDomId,
  reviewToDraft,
  toReviewLines,
  type ReviewField,
  type ReviewLine,
} from "@/lib/intake/review";
import { MODELS } from "@/lib/pricing/models";
import {
  IntakeResponseSchema,
  WORKLOAD_LIMITS,
} from "@/lib/schemas";
import {
  PROVIDERS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type Provider,
} from "@/lib/types";
import {
  validateDraft,
  type DraftField,
  type LineFieldErrors,
  type WorkloadDraft,
} from "@/lib/workload/form";
import {
  PROVIDER_LABELS,
  QUALITY_OPTION_LABELS,
  TASK_OPTION_LABELS,
} from "@/lib/workload/labels";

/**
 * Optional plain-English intake.
 *
 * The AI only extracts fields. Nothing is costed until the user edits and
 * confirms the review screen, and every failure leaves the typed text intact
 * and moves focus to the manual form.
 */

type Phase = "idle" | "loading" | "review" | "error" | "paused";

const GENERIC_ERROR =
  "We couldn't use the AI answer this time. The manual form below works the same way.";
const GENERIC_PAUSED =
  "AI intake is paused right now. The manual form below works the same way.";
/** Client-side backstop if the server/network never answers. */
const INTAKE_REQUEST_TIMEOUT_MS = 25_000;

const FIELD_ORDER: ReviewField[] = [
  "label",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "quality",
  "repeatedPrefixShare",
  "batchableShare",
];

const primaryButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-forest-deep disabled:cursor-not-allowed disabled:opacity-45";

const secondaryButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-card px-4 py-2.5 text-sm font-bold text-ink transition-colors hover:border-ink-soft/50 hover:bg-paper disabled:cursor-not-allowed disabled:opacity-45";

function inputClass(problem: boolean, extra = ""): string {
  return [
    "w-full rounded-xl border bg-white px-3.5 py-2.5 text-base text-ink transition-colors placeholder:text-ink-soft",
    problem ? "border-danger bg-danger-bg/50" : "border-line hover:border-ink-soft/50",
    extra,
  ].join(" ");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function focusManualForm(): void {
  window.requestAnimationFrame(() => {
    const form = document.getElementById("manual-workload-form");
    if (!form) return;
    form.focus({ preventScroll: true });
    form.scrollIntoView({ block: "start", behavior: "smooth" });
  });
}

type ControlProps = {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

function ReviewField({
  line,
  field,
  error,
  children,
}: {
  line: ReviewLine;
  field: ReviewField;
  error: string | undefined;
  children: (props: ControlProps) => ReactNode;
}) {
  const inferred = field === "label" ? false : line.inferred.includes(field);
  const explanation = field === "label" ? "" : INFERRED_EXPLANATIONS[field];
  const assumed = (line.assumed as ReviewField[]).includes(field);
  const needsInput = missingReviewFields(line).includes(field);
  const controlId = reviewFieldDomId(line.id, field);
  const hintId = `${controlId}-hint`;
  const errorId = `${controlId}-error`;
  const describedBy =
    [inferred ? hintId : null, error ? errorId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={controlId} className="text-sm font-semibold text-ink">
          {REVIEW_FIELD_LABELS[field]}
        </label>
        {inferred ? (
          <span className="rounded-full border border-amber-ink/30 bg-amber-bg px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-ink">
            Inferred
          </span>
        ) : null}
        {assumed ? (
          <span className="rounded-full border border-line bg-paper-deep px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-ink">
            Assumed
          </span>
        ) : null}
        {needsInput ? (
          <span className="rounded-full border border-danger/40 bg-danger-bg px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-danger">
            Needs input
          </span>
        ) : null}
      </div>
      {inferred ? (
        <p id={hintId} className="mt-1 text-xs leading-relaxed text-amber-ink">
          {explanation}
        </p>
      ) : null}
      <div className={inferred ? "mt-2" : "mt-1.5"}>
        {children({
          id: controlId,
          "aria-invalid": error || needsInput ? true : undefined,
          "aria-describedby": describedBy,
        })}
      </div>
      {error ? (
        <p id={errorId} className="mt-1.5 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ReviewTextField({
  line,
  field,
  value,
  onChange,
  error,
  type = "text",
  inputMode,
  min,
  max,
  step,
  placeholder,
  suffix,
}: {
  line: ReviewLine;
  field: ReviewField;
  value: string;
  onChange: (value: string) => void;
  error: string | undefined;
  type?: "text" | "number";
  inputMode?: "numeric" | "decimal";
  min?: number;
  max?: number;
  step?: number | "any";
  placeholder?: string;
  suffix?: string;
}) {
  const problem = !!error || missingReviewFields(line).includes(field);
  return (
    <ReviewField line={line} field={field} error={error}>
      {(props) => (
        <div className={suffix ? "relative" : undefined}>
          <input
            {...props}
            type={type}
            inputMode={inputMode}
            min={min}
            max={max}
            step={step}
            placeholder={placeholder}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className={inputClass(problem, suffix ? "pr-9" : "")}
          />
          {suffix ? (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm font-semibold text-ink-soft"
            >
              {suffix}
            </span>
          ) : null}
        </div>
      )}
    </ReviewField>
  );
}

export default function IntakeAssistant({
  onConfirm,
}: {
  /** Persist the confirmed draft and navigate. Returns false if storage failed. */
  onConfirm: (draft: WorkloadDraft) => boolean;
}) {
  const [description, setDescription] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [lines, setLines] = useState<ReviewLine[]>([]);
  const [errors, setErrors] = useState<Record<string, LineFieldErrors>>({});
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const reviewHeadingRef = useRef<HTMLHeadingElement>(null);

  const max = LIMITS.maxIntakeChars;
  const overLimit = description.length > max;
  const loading = phase === "loading";
  const paused = phase === "paused";

  useEffect(() => {
    if (phase === "review") reviewHeadingRef.current?.focus();
  }, [phase]);

  async function handleIntake(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || paused) return;

    const trimmed = description.trim();
    if (!trimmed) {
      setPhase("error");
      setMessage("Type a sentence or two about your workload, then try again.");
      textareaRef.current?.focus();
      return;
    }
    if (overLimit) {
      setPhase("error");
      setMessage(
        `Remove ${(description.length - max).toLocaleString("en-US")} characters, or use the manual form below.`,
      );
      textareaRef.current?.focus();
      return;
    }

    setPhase("loading");
    setMessage(null);
    setConfirmMessage(null);
    setErrors({});
    setLines([]);

    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      INTAKE_REQUEST_TIMEOUT_MS,
    );
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: trimmed }),
        signal: controller.signal,
      });
      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok || !isRecord(payload) || payload.ok !== true) {
        const isPaused = isRecord(payload) && payload.paused === true;
        const text =
          isRecord(payload) && typeof payload.message === "string"
            ? payload.message
            : isPaused
              ? GENERIC_PAUSED
              : GENERIC_ERROR;
        setPhase(isPaused ? "paused" : "error");
        setMessage(text);
        focusManualForm();
        return;
      }

      const parsed = IntakeResponseSchema.safeParse({ lines: payload.lines });
      if (!parsed.success) {
        setPhase("error");
        setMessage(GENERIC_ERROR);
        focusManualForm();
        return;
      }

      setLines(toReviewLines(parsed.data));
      setPhase("review");
    } catch {
      setPhase("error");
      setMessage(
        controller.signal.aborted
          ? "The AI took too long to answer. The manual form below works the same way."
          : GENERIC_ERROR,
      );
      focusManualForm();
    } finally {
      clearTimeout(timer);
    }
  }

  function updateLine(id: string, patch: Partial<ReviewLine>) {
    setLines((current) =>
      current.map((line) =>
        line.id === id
          ? {
              ...line,
              ...patch,
              // An edited value is the user's own, no longer our assumption.
              assumed: line.assumed.filter((field) => !(field in patch)),
            }
          : line,
      ),
    );
    setConfirmMessage(null);
    setErrors((current) => {
      const lineErrors = current[id];
      if (!lineErrors) return current;
      const nextLine = { ...lineErrors };
      for (const key of Object.keys(patch)) {
        if (key !== "id" && key !== "inferred") {
          delete nextLine[key as DraftField];
        }
      }
      const next = { ...current };
      if (Object.keys(nextLine).length > 0) next[id] = nextLine;
      else delete next[id];
      return next;
    });
  }

  function applyTypicalValues() {
    setLines((current) => current.map(fillTypicalValues));
    setConfirmMessage(null);
  }

  const canFillTypical = lines.some(
    (line) => fillTypicalValues(line).assumed.length > line.assumed.length,
  );

  function removeLine(id: string) {
    setLines((current) =>
      current.length > 1 ? current.filter((line) => line.id !== id) : current,
    );
    setConfirmMessage(null);
  }

  function firstProblem(): { lineId: string; field: ReviewField } | null {
    for (const line of lines) {
      const missing = new Set<ReviewField>(missingReviewFields(line));
      for (const field of FIELD_ORDER) {
        if (missing.has(field) || errors[line.id]?.[field]) {
          return { lineId: line.id, field };
        }
      }
    }
    return null;
  }

  function focusReviewField(lineId: string, field: ReviewField) {
    window.requestAnimationFrame(() => {
      const control = document.getElementById(reviewFieldDomId(lineId, field));
      control?.focus({ preventScroll: true });
      control?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  }

  function handleConfirm() {
    setConfirmMessage(null);

    const problem = firstProblem();
    if (problem) {
      setConfirmMessage("Fill the highlighted fields before calculating.");
      focusReviewField(problem.lineId, problem.field);
      return;
    }

    const draft = reviewToDraft(lines);
    const result = validateDraft(draft);
    setErrors(result.errors);
    if (!result.ok || !result.workload) {
      setConfirmMessage(
        result.formErrors[0] ??
          "Check the highlighted fields before calculating.",
      );
      for (const line of lines) {
        const lineErrors = result.errors[line.id];
        if (!lineErrors) continue;
        const firstField = FIELD_ORDER.find((field) => lineErrors[field]);
        if (firstField) {
          focusReviewField(line.id, firstField);
          break;
        }
      }
      return;
    }

    if (!onConfirm(draft)) {
      setConfirmMessage(
        "Your browser blocked local storage, so the results page can't load this estimate. Allow site storage or open this page in another browser.",
      );
    }
  }

  function startOver() {
    setPhase("idle");
    setLines([]);
    setErrors({});
    setConfirmMessage(null);
    setMessage(null);
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }

  return (
    <div className="space-y-5">
      <section
        aria-labelledby="intake-heading"
        className="rounded-3xl border border-line bg-card p-5 shadow-[4px_4px_0_var(--color-line)] sm:p-6"
      >
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-leaf-dark">
          Optional · plain-English intake
        </p>
        <h3
          id="intake-heading"
          className="mt-1 font-display text-xl font-bold text-forest-deep"
        >
          Describe your workload, review, then calculate
        </h3>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-soft">
          The AI only turns your sentence into form fields. It never sees prices
          and never does the maths. You check every value before anything is
          calculated.
        </p>

        <form
          noValidate
          onSubmit={handleIntake}
          aria-busy={loading}
          className="mt-4"
        >
          <label
            htmlFor="intake-description"
            className="block text-sm font-semibold text-ink"
          >
            Your workload in plain English
          </label>
          <p id="intake-hint" className="mt-1 text-xs leading-relaxed text-ink-soft">
            For example: “We run a support bot on GPT-4-class models, about 40k
            chats a month, long system prompt, and a nightly job that tags 200k
            tickets.”
          </p>
          <textarea
            id="intake-description"
            ref={textareaRef}
            rows={4}
            value={description}
            readOnly={loading}
            aria-invalid={overLimit ? true : undefined}
            aria-describedby={`intake-hint intake-counter${
              message && (phase === "error" || paused) ? " intake-message" : ""
            }`}
            onChange={(event) => {
              setDescription(event.target.value);
              if (phase === "error" || phase === "paused") {
                setPhase("idle");
                setMessage(null);
              }
            }}
            placeholder="A support bot on GPT-4-class models, 40k chats a month…"
            className={inputClass(overLimit, "mt-2 min-h-28 resize-y")}
          />
          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p
                id="intake-counter"
                className={`text-xs font-semibold ${
                  overLimit ? "text-danger" : "text-ink-soft"
                }`}
              >
                {description.length.toLocaleString("en-US")} /{" "}
                {max.toLocaleString("en-US")} characters
              </p>
              <p className="sr-only" role="status">
                {overLimit
                  ? `Too long by ${(
                      description.length - max
                    ).toLocaleString("en-US")} characters.`
                  : ""}
              </p>
            </div>
            <button
              type="submit"
              disabled={loading || paused || description.trim() === ""}
              className={primaryButtonClass}
            >
              {loading ? "Reading…" : paused ? "AI paused today" : "Extract workload"}
              {loading ? null : <span aria-hidden="true">→</span>}
            </button>
          </div>
        </form>

        <p role="status" aria-live="polite" className="mt-2 text-sm text-ink-soft">
          {loading
            ? "Reading your description. This usually takes a few seconds."
            : ""}
        </p>

        {message && (phase === "error" || paused) ? (
          <div
            id="intake-message"
            role="alert"
            className={`mt-3 rounded-2xl border px-4 py-3 text-sm font-medium ${
              paused
                ? "border-amber-ink/20 bg-amber-bg text-amber-ink"
                : "border-danger/40 bg-danger-bg text-danger"
            }`}
          >
            <p>{message}</p>
            <button
              type="button"
              onClick={focusManualForm}
              className="mt-2 inline-flex min-h-9 items-center rounded-lg border border-current/30 px-3 py-1.5 text-xs font-bold underline underline-offset-4"
            >
              Go to the manual form
            </button>
          </div>
        ) : null}
      </section>

      {phase === "review" && lines.length > 0 ? (
        <section
          aria-labelledby="intake-review-heading"
          className="rounded-3xl border-2 border-leaf/40 bg-mint/40 p-5 shadow-[4px_4px_0_var(--color-line)] sm:p-6"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-leaf-dark">
                Step 1.5 · check the extraction
              </p>
              <h3
                id="intake-review-heading"
                ref={reviewHeadingRef}
                tabIndex={-1}
                className="mt-1 font-display text-xl font-bold text-forest-deep focus:outline-none"
              >
                Review what the AI read
              </h3>
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-soft">
                Nothing has been calculated yet. Fix anything wrong, then
                confirm. “Inferred” means the AI worked it out from context, not
                from a number you gave. “Needs input” means it could not tell.
              </p>
            </div>
            <button
              type="button"
              onClick={startOver}
              className={secondaryButtonClass}
            >
              Start over
            </button>
          </div>

          {confirmMessage ? (
            <div
              role="alert"
              className="mt-4 rounded-2xl border border-danger/40 bg-danger-bg px-4 py-3 text-sm font-medium text-danger"
            >
              {confirmMessage}
            </div>
          ) : null}

          {canFillTypical ? (
            <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-line bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-2xl text-sm leading-relaxed text-ink-soft">
                Don’t know your token counts? Start from typical sizes for each
                task. They are marked “Assumed”, and unknown caching and batch
                shares are set to 0% so they can’t inflate your savings.
              </p>
              <button
                type="button"
                onClick={applyTypicalValues}
                className={`${secondaryButtonClass} shrink-0`}
              >
                Fill blanks with typical values
              </button>
            </div>
          ) : null}

          <div className="mt-5 space-y-4">
            {lines.map((line, index) => (
              <fieldset
                key={line.id}
                className="rounded-2xl border border-line bg-card p-4 sm:p-5"
              >
                <legend className="sr-only">
                  Extracted workload line {index + 1}
                </legend>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/80 pb-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="grid size-7 shrink-0 place-items-center rounded-lg bg-forest font-mono text-xs font-bold text-lime"
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <p className="min-w-0 break-words font-bold text-ink">
                      {line.label.trim() || `Line ${index + 1}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLine(line.id)}
                    disabled={lines.length <= 1}
                    aria-label={`Remove extracted line ${index + 1}`}
                    className="inline-flex min-h-9 items-center rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink-soft transition-colors hover:border-danger/40 hover:text-danger disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Remove line
                  </button>
                </div>

                <div className="mt-4 grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="sm:col-span-2">
                    <ReviewTextField
                      line={line}
                      field="label"
                      value={line.label}
                      onChange={(value) => updateLine(line.id, { label: value })}
                      error={errors[line.id]?.label}
                      placeholder="e.g. Support chat"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <ReviewField
                      line={line}
                      field="modelId"
                      error={errors[line.id]?.modelId}
                    >
                      {(props) => (
                        <select
                          {...props}
                          value={line.modelId}
                          onChange={(event) =>
                            updateLine(line.id, { modelId: event.target.value })
                          }
                          className={inputClass(
                            !!errors[line.id]?.modelId ||
                              missingReviewFields(line).includes("modelId"),
                          )}
                        >
                          <option value="">Choose a model…</option>
                          {PROVIDERS.map((provider: Provider) => {
                            const models = MODELS.filter(
                              (model) => model.provider === provider,
                            );
                            if (models.length === 0) return null;
                            return (
                              <optgroup
                                key={provider}
                                label={PROVIDER_LABELS[provider]}
                              >
                                {models.map((model) => (
                                  <option key={model.id} value={model.id}>
                                    {model.displayName}
                                  </option>
                                ))}
                              </optgroup>
                            );
                          })}
                        </select>
                      )}
                    </ReviewField>
                  </div>

                  <ReviewTextField
                    line={line}
                    field="requestsPerMonth"
                    value={line.requestsPerMonth}
                    onChange={(value) =>
                      updateLine(line.id, { requestsPerMonth: value })
                    }
                    error={errors[line.id]?.requestsPerMonth}
                    type="number"
                    inputMode="numeric"
                    min={WORKLOAD_LIMITS.requestsPerMonth.min}
                    max={WORKLOAD_LIMITS.requestsPerMonth.max}
                    step={1}
                    placeholder="100000"
                  />

                  <ReviewTextField
                    line={line}
                    field="avgInputTokens"
                    value={line.avgInputTokens}
                    onChange={(value) =>
                      updateLine(line.id, { avgInputTokens: value })
                    }
                    error={errors[line.id]?.avgInputTokens}
                    type="number"
                    inputMode="numeric"
                    min={WORKLOAD_LIMITS.avgInputTokens.min}
                    max={WORKLOAD_LIMITS.avgInputTokens.max}
                    step={1}
                    placeholder="2000"
                  />

                  <ReviewTextField
                    line={line}
                    field="avgOutputTokens"
                    value={line.avgOutputTokens}
                    onChange={(value) =>
                      updateLine(line.id, { avgOutputTokens: value })
                    }
                    error={errors[line.id]?.avgOutputTokens}
                    type="number"
                    inputMode="numeric"
                    min={WORKLOAD_LIMITS.avgOutputTokens.min}
                    max={WORKLOAD_LIMITS.avgOutputTokens.max}
                    step={1}
                    placeholder="500"
                  />

                  <ReviewField
                    line={line}
                    field="taskType"
                    error={errors[line.id]?.taskType}
                  >
                    {(props) => (
                      <select
                        {...props}
                        value={line.taskType}
                        onChange={(event) =>
                          updateLine(line.id, {
                            taskType: event.target.value as ReviewLine["taskType"],
                          })
                        }
                        className={inputClass(
                          !!errors[line.id]?.taskType ||
                            missingReviewFields(line).includes("taskType"),
                        )}
                      >
                        <option value="">Choose a task type…</option>
                        {TASK_TYPES.map((task) => (
                          <option key={task} value={task}>
                            {TASK_OPTION_LABELS[task]}
                          </option>
                        ))}
                      </select>
                    )}
                  </ReviewField>

                  <ReviewField
                    line={line}
                    field="quality"
                    error={errors[line.id]?.quality}
                  >
                    {(props) => (
                      <select
                        {...props}
                        value={line.quality}
                        onChange={(event) =>
                          updateLine(line.id, {
                            quality: event.target.value as ReviewLine["quality"],
                          })
                        }
                        className={inputClass(
                          !!errors[line.id]?.quality ||
                            missingReviewFields(line).includes("quality"),
                        )}
                      >
                        <option value="">Choose a quality bar…</option>
                        {QUALITY_REQUIREMENTS.map((quality) => (
                          <option key={quality} value={quality}>
                            {QUALITY_OPTION_LABELS[quality]}
                          </option>
                        ))}
                      </select>
                    )}
                  </ReviewField>

                  <ReviewTextField
                    line={line}
                    field="repeatedPrefixShare"
                    value={line.repeatedPrefixShare}
                    onChange={(value) =>
                      updateLine(line.id, { repeatedPrefixShare: value })
                    }
                    error={errors[line.id]?.repeatedPrefixShare}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    step="any"
                    placeholder="50"
                    suffix="%"
                  />

                  <ReviewTextField
                    line={line}
                    field="batchableShare"
                    value={line.batchableShare}
                    onChange={(value) =>
                      updateLine(line.id, { batchableShare: value })
                    }
                    error={errors[line.id]?.batchableShare}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    step="any"
                    placeholder="20"
                    suffix="%"
                  />
                </div>
              </fieldset>
            ))}
          </div>

          <div className="mt-5 flex flex-col gap-4 rounded-2xl bg-forest p-4 text-white sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm leading-relaxed text-mist">
              Confirming saves these lines in this browser and opens the
              deterministic results page. Nothing is sent anywhere else.
            </p>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-lime px-5 py-2.5 text-sm font-bold text-forest-deep transition-colors hover:bg-white"
            >
              Confirm and calculate
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
