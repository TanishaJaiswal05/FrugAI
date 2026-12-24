"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import LineFields, {
  type FieldTag,
  type LineValues,
} from "@/components/LineFields";
import { primaryButton, quietButton, secondaryButton } from "@/components/ui";
import { LIMITS } from "@/lib/guards/limits";
import {
  INFERRED_EXPLANATIONS,
  fillTypicalValues,
  missingReviewFields,
  reviewFieldDomId,
  reviewToDraft,
  toReviewLines,
  type ReviewField,
  type ReviewLine,
} from "@/lib/intake/review";
import { IntakeResponseSchema } from "@/lib/schemas";
import {
  validateDraft,
  type DraftField,
  type LineFieldErrors,
  type WorkloadDraft,
} from "@/lib/workload/form";

/**
 * Plain-English intake.
 *
 * The AI only extracts fields. Nothing is costed until the user edits and
 * confirms the review screen, and every failure keeps the typed text and hands
 * over to the manual form.
 */

type Phase = "idle" | "loading" | "review" | "error" | "paused";

const GENERIC_ERROR =
  "We couldn’t use the AI answer this time. Enter your numbers here instead.";
const GENERIC_PAUSED =
  "AI intake is paused right now. Enter your numbers here instead.";
/** Client-side backstop if the server/network never answers. */
const INTAKE_REQUEST_TIMEOUT_MS = 25_000;

const FIELD_ORDER: ReviewField[] = [
  "label",
  "modelId",
  "taskType",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "quality",
  "repeatedPrefixShare",
  "batchableShare",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Mark every value the visitor did not state themselves. */
function reviewTags(line: ReviewLine): Partial<Record<ReviewField, FieldTag>> {
  const tags: Partial<Record<ReviewField, FieldTag>> = {};
  for (const field of line.inferred) {
    tags[field] = { text: "Inferred", hint: INFERRED_EXPLANATIONS[field] };
  }
  for (const field of line.assumed) {
    tags[field] = { text: "Assumed", hint: "A typical starting value." };
  }
  for (const field of missingReviewFields(line)) {
    tags[field] = { text: "Needs input", urgent: true };
  }
  return tags;
}

export default function IntakeAssistant({
  onConfirm,
  onFallback,
  children,
}: {
  /** Persist the confirmed draft and navigate. Returns false if storage failed. */
  onConfirm: (draft: WorkloadDraft) => boolean;
  /** Hand over to the manual form when the AI can't answer. */
  onFallback: (message: string) => void;
  /** Shown under the composer, and hidden during review. */
  children?: ReactNode;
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
        `Remove ${(description.length - max).toLocaleString("en-US")} characters to continue.`,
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
        onFallback(text);
        return;
      }

      const parsed = IntakeResponseSchema.safeParse({ lines: payload.lines });
      if (!parsed.success) {
        setPhase("error");
        setMessage(GENERIC_ERROR);
        onFallback(GENERIC_ERROR);
        return;
      }

      setLines(toReviewLines(parsed.data));
      setPhase("review");
    } catch {
      const text = controller.signal.aborted
        ? "The AI took too long to answer. Enter your numbers here instead."
        : GENERIC_ERROR;
      setPhase("error");
      setMessage(text);
      onFallback(text);
    } finally {
      clearTimeout(timer);
    }
  }

  function updateLine(id: string, patch: Partial<LineValues>) {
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
        "Your browser blocked local storage, so the results page can’t load this estimate. Allow site storage, then try again.",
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

  if (phase === "review" && lines.length > 0) {
    return (
      <section
        aria-labelledby="intake-review-heading"
        className="rounded-3xl border border-line p-5 text-left sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="intake-review-heading"
              ref={reviewHeadingRef}
              tabIndex={-1}
              className="text-xl font-semibold tracking-tight focus:outline-none"
            >
              Check what we read
            </h2>
            <p className="mt-1 text-[15px] text-ink-soft">
              Correct anything that looks off. Tagged values are not your exact
              words.
            </p>
          </div>
          <button
            type="button"
            onClick={startOver}
            className={`${quietButton} -mr-2 -mt-1.5 shrink-0`}
          >
            Start over
          </button>
        </div>

        {canFillTypical ? (
          <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[15px] text-ink">
              Don’t know your token counts?
              <span className="block text-sm text-ink-soft">
                Typical sizes work as a start. Unknown shares become 0%.
              </span>
            </p>
            <button
              type="button"
              onClick={applyTypicalValues}
              className={secondaryButton}
            >
              Use typical values
            </button>
          </div>
        ) : null}

        <div className="mt-6 divide-y divide-line">
          {lines.map((line, index) => (
            <LineFields
              key={line.id}
              legend={`Extracted workload ${index + 1}`}
              values={line}
              errors={errors[line.id] ?? {}}
              tags={reviewTags(line)}
              fieldId={(field) => reviewFieldDomId(line.id, field)}
              onChange={(patch) => updateLine(line.id, patch)}
              onRemove={
                lines.length > 1 ? () => removeLine(line.id) : undefined
              }
            />
          ))}
        </div>

        {confirmMessage ? (
          <p
            role="alert"
            className="mb-4 rounded-xl bg-danger-soft px-4 py-3 text-[15px] text-danger"
          >
            {confirmMessage}
          </p>
        ) : null}
        <button
          type="button"
          onClick={handleConfirm}
          className={`${primaryButton} w-full sm:w-auto`}
        >
          See my savings
        </button>
      </section>
    );
  }

  const showMessage = !!message && (phase === "error" || paused);
  // The counter only matters near the limit.
  const showCounter = description.length > max * 0.8;

  return (
    <>
      <form
        noValidate
        onSubmit={handleIntake}
        aria-busy={loading}
        className={`rounded-3xl border bg-canvas p-3 text-left shadow-[0_2px_12px_rgb(27_27_31/0.06)] transition-colors focus-within:border-ink-soft ${
          overLimit ? "border-danger" : "border-line-strong"
        }`}
      >
        <label htmlFor="intake-description" className="sr-only">
          Your workload in plain English
        </label>
        <textarea
          id="intake-description"
          ref={textareaRef}
          rows={3}
          value={description}
          readOnly={loading}
          aria-invalid={overLimit ? true : undefined}
          aria-describedby={`intake-counter${showMessage ? " intake-message" : ""}`}
          onChange={(event) => {
            setDescription(event.target.value);
            if (phase === "error" || phase === "paused") {
              setPhase("idle");
              setMessage(null);
            }
          }}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder="We run a support bot on GPT-6.2 Sol, about 40k chats a month, plus a nightly job that tags 200k tickets a month."
          className="block max-h-80 min-h-24 w-full resize-none bg-transparent px-2.5 py-2 text-[17px] leading-relaxed text-ink [field-sizing:content] placeholder:text-ink-soft focus:outline-none"
        />
        <div className="flex items-center justify-between gap-3 pl-2.5">
          <p
            id="intake-counter"
            className={`text-sm ${overLimit ? "text-danger" : "text-ink-soft"} ${
              showCounter ? "" : "sr-only"
            }`}
          >
            {description.length.toLocaleString("en-US")} /{" "}
            {max.toLocaleString("en-US")} characters
          </p>
          <p role="status" className="text-sm text-ink-soft">
            {loading
              ? "Reading your description…"
              : overLimit
                ? `Too long by ${(description.length - max).toLocaleString("en-US")}`
                : ""}
          </p>
          <button
            type="submit"
            disabled={loading || paused || description.trim() === ""}
            className={primaryButton}
          >
            {loading ? "Reading" : paused ? "AI paused" : "Estimate my bill"}
          </button>
        </div>
      </form>

      {showMessage ? (
        <p
          id="intake-message"
          role="alert"
          className="mt-3 rounded-xl bg-surface px-4 py-3 text-left text-[15px] text-ink"
        >
          {message}
        </p>
      ) : null}

      {children}
    </>
  );
}
