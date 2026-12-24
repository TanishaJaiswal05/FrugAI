"use client";

import { useRouter } from "next/navigation";
import {
  useSyncExternalStore,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { MODELS } from "@/lib/pricing/models";
import {
  PROVIDERS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type Provider,
} from "@/lib/types";
import { EXAMPLE_WORKLOADS, type WorkloadExample } from "@/lib/workload/examples";
import {
  MAX_LINES,
  MIN_LINES,
  NUMERIC_FIELD_RULES,
  createDefaultDraft,
  createLineDraft,
  defaultModelForProvider,
  errorDomId,
  fieldDomId,
  firstInvalidFieldId,
  modelsForProvider,
  nextLineId,
  validateDraft,
  type DraftField,
  type LineDraft,
  type LineFieldErrors,
  type WorkloadDraft,
} from "@/lib/workload/form";
import {
  PROVIDER_LABELS,
  QUALITY_OPTION_LABELS,
  TASK_OPTION_LABELS,
  formatListPrice,
} from "@/lib/workload/labels";
import {
  DRAFT_STORAGE_KEY,
  getBrowserStorage,
  parseStoredDraft,
  saveStoredDraft,
} from "@/lib/workload/storage";
import IntakeAssistant from "@/components/IntakeAssistant";

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const DEFAULT_WORKLOAD: WorkloadDraft = createDefaultDraft();
let cachedRaw: string | null | undefined;
let cachedRestored: WorkloadDraft | null = null;

/**
 * Reads the saved draft on the client, caching by raw string so repeated
 * renders return the same value. Corrupted, outdated or stale drafts return
 * null and the form falls back to defaults.
 */
function loadRestoredDraft(): WorkloadDraft | null {
  const storage = getBrowserStorage();
  if (!storage) return null;
  let raw: string | null;
  try {
    raw = storage.getItem(DRAFT_STORAGE_KEY);
  } catch {
    return null;
  }
  if (raw === cachedRaw) return cachedRestored;
  cachedRaw = raw;
  cachedRestored = parseStoredDraft(raw);
  return cachedRestored;
}

/**
 * The server and first hydration pass always render the built-in default
 * workload, so markup matches exactly and the form is usable immediately.
 * After hydration the saved draft (if valid) replaces the default, and
 * storage availability is checked without ever touching window during SSR.
 */
export default function WorkloadForm() {
  return <WorkloadFormInner />;
}

function controlClass(hasError: boolean, extra = ""): string {
  return [
    "w-full rounded-xl border bg-white px-3.5 py-2.5 text-base text-ink transition-colors placeholder:text-ink-soft hover:border-ink-soft/50",
    hasError ? "border-danger bg-danger-bg/50" : "border-line",
    extra,
  ].join(" ");
}

const secondaryButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-card px-4 py-2.5 text-sm font-bold text-ink transition-colors hover:border-ink-soft/50 hover:bg-paper disabled:cursor-not-allowed disabled:opacity-45";

const smallQuietButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl px-3 py-2 text-sm font-semibold text-ink-soft underline decoration-line underline-offset-4 transition-colors hover:text-ink hover:decoration-leaf";

function hintDomId(lineId: string, field: DraftField): string {
  return `hint-${lineId}-${field}`;
}

function fieldAria(
  lineId: string,
  field: DraftField,
  error: string | undefined,
  hintId?: string,
) {
  const describedBy = [
    hintId,
    error ? errorDomId(lineId, field) : undefined,
  ]
    .filter(Boolean)
    .join(" ");
  return {
    id: fieldDomId(lineId, field),
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy || undefined,
  } as const;
}

function FieldShell({
  htmlFor,
  label,
  hint,
  hintId,
  error,
  errorId,
  className,
  children,
}: {
  htmlFor: string;
  label: string;
  hint?: string;
  hintId?: string;
  error?: string;
  errorId: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label
        htmlFor={htmlFor}
        className="block text-sm font-semibold text-ink"
      >
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {hint ? (
        <p id={hintId} className="mt-1.5 text-xs text-ink-soft">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-danger"
        >
          <span aria-hidden="true" className="font-bold">
            !
          </span>
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

function WorkloadFormInner() {
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot,
  );
  const [draftOverride, setDraftOverride] = useState<WorkloadDraft | null>(
    null,
  );
  const [errors, setErrors] = useState<Record<string, LineFieldErrors>>({});
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [storageWriteFailed, setStorageWriteFailed] = useState(false);
  const [exampleNote, setExampleNote] = useState<string | null>(null);

  const restored =
    hydrated && draftOverride === null ? loadRestoredDraft() : null;
  const draft = draftOverride ?? restored ?? DEFAULT_WORKLOAD;
  const storageBlocked =
    hydrated && (getBrowserStorage() == null || storageWriteFailed);

  function commit(next: WorkloadDraft): boolean {
    setDraftOverride(next);
    const ok = saveStoredDraft(next);
    setStorageWriteFailed(!ok);
    return ok;
  }

  function applyValidation(result: ReturnType<typeof validateDraft>) {
    setErrors(result.errors);
    setFormErrors(result.formErrors);
  }

  function updateLine(id: string, patch: Partial<LineDraft>) {
    const next: WorkloadDraft = {
      lines: draft.lines.map((line) =>
        line.id === id ? { ...line, ...patch } : line,
      ),
    };
    commit(next);
    setExampleNote(null);
    if (submitted) applyValidation(validateDraft(next));
  }

  function handleProviderChange(line: LineDraft, provider: Provider) {
    const models = modelsForProvider(provider);
    const keepsModel = models.some((model) => model.id === line.modelId);
    updateLine(line.id, {
      provider,
      modelId: keepsModel ? line.modelId : defaultModelForProvider(provider),
    });
  }

  function addLine() {
    if (draft.lines.length >= MAX_LINES) return;
    const id = nextLineId(draft.lines);
    const next: WorkloadDraft = {
      lines: [...draft.lines, createLineDraft(id, draft.lines.length)],
    };
    commit(next);
    setExampleNote(null);
    if (submitted) applyValidation(validateDraft(next));
  }

  function removeLine(id: string) {
    if (draft.lines.length <= MIN_LINES) return;
    const next: WorkloadDraft = {
      lines: draft.lines.filter((line) => line.id !== id),
    };
    commit(next);
    setExampleNote(null);
    if (submitted || Object.keys(errors).length > 0 || formErrors.length > 0) {
      applyValidation(validateDraft(next));
    }
  }

  function resetDraft() {
    const next = createDefaultDraft();
    commit(next);
    setErrors({});
    setFormErrors([]);
    setSubmitted(false);
    setExampleNote(null);
  }

  function loadExample(example: WorkloadExample) {
    const next: WorkloadDraft = {
      lines: example.draft.lines.map((line) => ({ ...line })),
    };
    setDraftOverride(next);
    setErrors({});
    setFormErrors([]);
    setSubmitted(false);
    const ok = saveStoredDraft(next);
    setStorageWriteFailed(!ok);
    if (!ok) {
      setFormErrors([
        "Your browser blocked local storage, so a one-click example can’t carry over to the results page. Edit the form below and try again in a browser with storage enabled.",
      ]);
      return;
    }
    setExampleNote(`Loaded “${example.name}”. Opening its results…`);
    router.push("/results");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    const result = validateDraft(draft);
    applyValidation(result);
    if (!result.ok || !result.workload) {
      const firstField = firstInvalidFieldId(draft, result.errors);
      if (firstField) {
        window.requestAnimationFrame(() => {
          document.getElementById(firstField)?.focus();
        });
      }
      return;
    }
    const ok = saveStoredDraft(draft);
    setStorageWriteFailed(!ok);
    if (!ok) {
      setFormErrors([
        "Your browser blocked local storage, so the results page can’t load this estimate. Allow site storage or open this page in another browser.",
      ]);
      return;
    }
    router.push("/results");
  }

  /**
   * Accept a reviewed AI extraction: re-id the lines so later "add line"
   * actions keep working, persist, then open the deterministic results page.
   * Returns false when storage is blocked so the intake UI can explain it.
   */
  function applyIntake(extracted: WorkloadDraft): boolean {
    const next: WorkloadDraft = {
      lines: extracted.lines.map((line, index) => ({
        ...line,
        id: `line-${index + 1}`,
      })),
    };
    const ok = commit(next);
    if (!ok) return false;
    setErrors({});
    setFormErrors([]);
    setSubmitted(false);
    setExampleNote(null);
    router.push("/results");
    return true;
  }

  const fieldErrorCount = Object.values(errors).reduce(
    (count, lineErrors) => count + Object.keys(lineErrors).length,
    0,
  );
  const hasErrors = fieldErrorCount + formErrors.length > 0;

  return (
    <div className="space-y-6">
      <IntakeAssistant onConfirm={applyIntake} />

      <div className="flex flex-wrap items-center gap-2">
        <h3
          id="examples-heading"
          className="mr-1 text-sm font-semibold text-ink-soft"
        >
          Or try an example
        </h3>
        <ul aria-labelledby="examples-heading" className="flex flex-wrap gap-2">
          {EXAMPLE_WORKLOADS.map((example) => (
            <li key={example.id}>
              <button
                type="button"
                onClick={() => loadExample(example)}
                className="inline-flex min-h-11 items-center rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-leaf hover:bg-mint"
              >
                {example.name}
              </button>
            </li>
          ))}
        </ul>
        {exampleNote ? (
          <p role="status" className="text-sm font-semibold text-leaf-dark">
            {exampleNote}
          </p>
        ) : null}
      </div>

      <h3 className="pt-6 font-display text-2xl font-bold text-forest-deep">
        Or enter the numbers yourself
      </h3>

      <form
        noValidate
        id="manual-workload-form"
        tabIndex={-1}
        onSubmit={handleSubmit}
        aria-label="Workload details"
        className="space-y-5 scroll-mt-24 focus:outline-none focus:ring-4 focus:ring-leaf/25"
      >
        {hasErrors ? (
          <div
            role="alert"
            className="rounded-2xl border border-danger/40 bg-danger-bg px-5 py-4 text-danger"
          >
            <p className="font-bold">
              {fieldErrorCount > 0
                ? `Check ${fieldErrorCount} highlighted ${
                    fieldErrorCount === 1 ? "field" : "fields"
                  } before calculating.`
                : "Fix the issue below before calculating."}
            </p>
            {formErrors.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm font-medium">
                {formErrors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {storageBlocked ? (
          <p
            role="status"
            className="rounded-2xl border border-amber-ink/20 bg-amber-bg px-4 py-3 text-sm font-medium text-amber-ink"
          >
            Local saving is unavailable in this browser, so entries may not
            survive a reload. You can still validate and calculate this
            workload.
          </p>
        ) : null}

        <div className="space-y-5">
          {draft.lines.map((line, index) => (
            <LineEditor
              key={line.id}
              line={line}
              index={index}
              total={draft.lines.length}
              errors={errors[line.id] ?? {}}
              onChange={(patch) => updateLine(line.id, patch)}
              onProviderChange={(provider) =>
                handleProviderChange(line, provider)
              }
              onRemove={() => removeLine(line.id)}
            />
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={addLine}
            disabled={draft.lines.length >= MAX_LINES}
            className={secondaryButtonClass}
          >
            {draft.lines.length >= MAX_LINES
              ? `Limit of ${MAX_LINES} reached`
              : "+ Add another workload"}
          </button>
          <button
            type="button"
            onClick={resetDraft}
            className={smallQuietButtonClass}
          >
            Reset
          </button>
          <button
            type="submit"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-forest px-8 py-3 text-base font-bold text-white transition-colors hover:bg-forest-deep sm:ml-auto"
          >
            Calculate savings
          </button>
        </div>
      </form>
    </div>
  );
}

function LineEditor({
  line,
  index,
  total,
  errors,
  onChange,
  onProviderChange,
  onRemove,
}: {
  line: LineDraft;
  index: number;
  total: number;
  errors: LineFieldErrors;
  onChange: (patch: Partial<LineDraft>) => void;
  onProviderChange: (provider: Provider) => void;
  onRemove: () => void;
}) {
  const models = modelsForProvider(line.provider);
  const selectedModel = MODELS.find((model) => model.id === line.modelId) ?? null;
  const modelHint = selectedModel ? formatListPrice(selectedModel) : undefined;

  const errorId = (field: DraftField) => errorDomId(line.id, field);
  const modelHintId = hintDomId(line.id, "modelId");
  const prefixHintId = hintDomId(line.id, "repeatedPrefixShare");
  const batchHintId = hintDomId(line.id, "batchableShare");

  return (
    <fieldset className="rounded-2xl border border-line bg-card p-5 sm:p-8">
      <legend className="sr-only">Workload line {index + 1}</legend>
      {total > MIN_LINES ? (
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="min-w-0 break-words font-bold text-ink">
            {line.label.trim() || `Workload ${index + 1}`}
          </p>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove workload ${index + 1}`}
            className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-ink-soft hover:text-danger hover:underline"
          >
            Remove
          </button>
        </div>
      ) : null}

      <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
        <FieldShell
          htmlFor={fieldDomId(line.id, "label")}
          label="Name"
          error={errors.label}
          errorId={errorId("label")}
          className="sm:col-span-2"
        >
          <input
            type="text"
            autoComplete="off"
            placeholder="e.g. Support chat"
            {...fieldAria(line.id, "label", errors.label)}
            value={line.label}
            onChange={(event) => onChange({ label: event.target.value })}
            className={controlClass(!!errors.label)}
          />
        </FieldShell>

        <FieldShell
          htmlFor={fieldDomId(line.id, "provider")}
          label="Provider"
          error={errors.provider}
          errorId={errorId("provider")}
        >
          <select
            {...fieldAria(line.id, "provider", errors.provider)}
            value={line.provider}
            onChange={(event) =>
              onProviderChange(event.target.value as Provider)
            }
            className={controlClass(!!errors.provider)}
          >
            {PROVIDERS.map((provider) => (
              <option key={provider} value={provider}>
                {PROVIDER_LABELS[provider]}
              </option>
            ))}
          </select>
        </FieldShell>

        <FieldShell
          htmlFor={fieldDomId(line.id, "modelId")}
          label="Current model"
          hint={modelHint}
          hintId={modelHintId}
          error={errors.modelId}
          errorId={errorId("modelId")}
        >
          <select
            {...fieldAria(line.id, "modelId", errors.modelId, modelHintId)}
            value={line.modelId}
            onChange={(event) => onChange({ modelId: event.target.value })}
            className={controlClass(!!errors.modelId)}
          >
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {model.displayName}
              </option>
            ))}
          </select>
        </FieldShell>

        <FieldShell
          htmlFor={fieldDomId(line.id, "requestsPerMonth")}
          label="Requests per month"
          error={errors.requestsPerMonth}
          errorId={errorId("requestsPerMonth")}
        >
          <input
            type="number"
            inputMode="numeric"
            min={NUMERIC_FIELD_RULES.requestsPerMonth.min}
            max={NUMERIC_FIELD_RULES.requestsPerMonth.max}
            step={1}
            placeholder="100000"
            {...fieldAria(line.id, "requestsPerMonth", errors.requestsPerMonth)}
            value={line.requestsPerMonth}
            onChange={(event) =>
              onChange({ requestsPerMonth: event.target.value })
            }
            className={controlClass(!!errors.requestsPerMonth)}
          />
        </FieldShell>

        <FieldShell
          htmlFor={fieldDomId(line.id, "avgInputTokens")}
          label="Input tokens per request"
          error={errors.avgInputTokens}
          errorId={errorId("avgInputTokens")}
        >
          <input
            type="number"
            inputMode="numeric"
            min={NUMERIC_FIELD_RULES.avgInputTokens.min}
            max={NUMERIC_FIELD_RULES.avgInputTokens.max}
            step={1}
            placeholder="2000"
            {...fieldAria(line.id, "avgInputTokens", errors.avgInputTokens)}
            value={line.avgInputTokens}
            onChange={(event) =>
              onChange({ avgInputTokens: event.target.value })
            }
            className={controlClass(!!errors.avgInputTokens)}
          />
        </FieldShell>

        <FieldShell
          htmlFor={fieldDomId(line.id, "avgOutputTokens")}
          label="Output tokens per request"
          error={errors.avgOutputTokens}
          errorId={errorId("avgOutputTokens")}
        >
          <input
            type="number"
            inputMode="numeric"
            min={NUMERIC_FIELD_RULES.avgOutputTokens.min}
            max={NUMERIC_FIELD_RULES.avgOutputTokens.max}
            step={1}
            placeholder="500"
            {...fieldAria(line.id, "avgOutputTokens", errors.avgOutputTokens)}
            value={line.avgOutputTokens}
            onChange={(event) =>
              onChange({ avgOutputTokens: event.target.value })
            }
            className={controlClass(!!errors.avgOutputTokens)}
          />
        </FieldShell>

        <FieldShell
          htmlFor={fieldDomId(line.id, "taskType")}
          label="Task type"
          error={errors.taskType}
          errorId={errorId("taskType")}
        >
          <select
            {...fieldAria(line.id, "taskType", errors.taskType)}
            value={line.taskType}
            onChange={(event) =>
              onChange({ taskType: event.target.value as LineDraft["taskType"] })
            }
            className={controlClass(!!errors.taskType)}
          >
            {TASK_TYPES.map((task) => (
              <option key={task} value={task}>
                {TASK_OPTION_LABELS[task]}
              </option>
            ))}
          </select>
        </FieldShell>

        <FieldShell
          htmlFor={fieldDomId(line.id, "quality")}
          label="Quality needed"
          error={errors.quality}
          errorId={errorId("quality")}
          className="sm:col-span-2"
        >
          <select
            {...fieldAria(line.id, "quality", errors.quality)}
            value={line.quality}
            onChange={(event) =>
              onChange({
                quality: event.target.value as LineDraft["quality"],
              })
            }
            className={controlClass(!!errors.quality)}
          >
            {QUALITY_REQUIREMENTS.map((quality) => (
              <option key={quality} value={quality}>
                {QUALITY_OPTION_LABELS[quality]}
              </option>
            ))}
          </select>
        </FieldShell>

        <FieldShell
          htmlFor={fieldDomId(line.id, "repeatedPrefixShare")}
          label="Repeated input"
          hint="System prompt or shared context"
          hintId={prefixHintId}
          error={errors.repeatedPrefixShare}
          errorId={errorId("repeatedPrefixShare")}
        >
          <div className="relative">
            <input
              type="number"
              inputMode="decimal"
              min={NUMERIC_FIELD_RULES.repeatedPrefixShare.min}
              max={NUMERIC_FIELD_RULES.repeatedPrefixShare.max}
              step="any"
              placeholder="50"
              {...fieldAria(
                line.id,
                "repeatedPrefixShare",
                errors.repeatedPrefixShare,
                prefixHintId,
              )}
              value={line.repeatedPrefixShare}
              onChange={(event) =>
                onChange({ repeatedPrefixShare: event.target.value })
              }
              className={controlClass(!!errors.repeatedPrefixShare, "pr-9")}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm font-semibold text-ink-soft"
            >
              %
            </span>
          </div>
        </FieldShell>

        <FieldShell
          htmlFor={fieldDomId(line.id, "batchableShare")}
          label="Can be batched"
          hint="Can wait up to 24 hours"
          hintId={batchHintId}
          error={errors.batchableShare}
          errorId={errorId("batchableShare")}
        >
          <div className="relative">
            <input
              type="number"
              inputMode="decimal"
              min={NUMERIC_FIELD_RULES.batchableShare.min}
              max={NUMERIC_FIELD_RULES.batchableShare.max}
              step="any"
              placeholder="20"
              {...fieldAria(
                line.id,
                "batchableShare",
                errors.batchableShare,
                batchHintId,
              )}
              value={line.batchableShare}
              onChange={(event) =>
                onChange({ batchableShare: event.target.value })
              }
              className={controlClass(!!errors.batchableShare, "pr-9")}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm font-semibold text-ink-soft"
            >
              %
            </span>
          </div>
        </FieldShell>
      </div>
    </fieldset>
  );
}
