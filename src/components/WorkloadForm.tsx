"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import IntakeAssistant from "@/components/IntakeAssistant";
import LineFields, { type LineValues } from "@/components/LineFields";
import { PlusIcon } from "@/components/icons";
import { primaryButton, quietButton } from "@/components/ui";
import { baselineMonthlyCost } from "@/lib/engine";
import { MODELS } from "@/lib/pricing/models";
import { EXAMPLE_WORKLOADS, type WorkloadExample } from "@/lib/workload/examples";
import {
  MAX_LINES,
  MIN_LINES,
  createDefaultDraft,
  createLineDraft,
  fieldDomId,
  firstInvalidFieldId,
  nextLineId,
  validateDraft,
  type LineDraft,
  type LineFieldErrors,
  type WorkloadDraft,
} from "@/lib/workload/form";
import { formatUsd } from "@/lib/workload/labels";
import {
  DRAFT_STORAGE_KEY,
  getBrowserStorage,
  parseStoredDraft,
  saveStoredDraft,
} from "@/lib/workload/storage";

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/** `/#numbers` opens the form directly, so "Edit" on the results page can link to it. */
const FORM_HASH = "#numbers";

function subscribeToHash(onChange: () => void) {
  onChange();
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
  };
}

const isFormHash = () => window.location.hash === FORM_HASH;

function showMode(mode: "describe" | "numbers") {
  const { pathname, search } = window.location;
  window.history.replaceState(
    null,
    "",
    mode === "numbers" ? FORM_HASH : `${pathname}${search}`,
  );
  window.dispatchEvent(new Event("hashchange"));
}

const STORAGE_BLOCKED =
  "Your browser blocked local storage, so the results page can’t load this estimate. Allow site storage, then try again.";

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

/** Today's bill for the numbers on screen, or null while any are invalid. */
function currentBill(draft: WorkloadDraft): number | null {
  const { workload } = validateDraft(draft);
  if (!workload) return null;
  return workload.lines.reduce((sum, line) => {
    const model = MODELS.find((item) => item.id === line.modelId);
    return model ? sum + baselineMonthlyCost(line, model) : sum;
  }, 0);
}

/**
 * The start of every estimate: describe the workload, or enter the numbers.
 * The server and first hydration pass always render the built-in default
 * workload, so markup matches; a valid saved draft replaces it afterwards.
 */
export default function WorkloadForm() {
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot,
  );
  const numbersMode = useSyncExternalStore(
    subscribeToHash,
    isFormHash,
    getServerSnapshot,
  );
  const [draftOverride, setDraftOverride] = useState<WorkloadDraft | null>(
    null,
  );
  const [errors, setErrors] = useState<Record<string, LineFieldErrors>>({});
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [storageWriteFailed, setStorageWriteFailed] = useState(false);
  const [intakeNotice, setIntakeNotice] = useState<string | null>(null);

  const restored =
    hydrated && draftOverride === null ? loadRestoredDraft() : null;
  const draft = draftOverride ?? restored ?? DEFAULT_WORKLOAD;
  const storageBlocked =
    hydrated && (getBrowserStorage() == null || storageWriteFailed);
  const bill = currentBill(draft);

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

  function clearValidation() {
    setErrors({});
    setFormErrors([]);
    setSubmitted(false);
  }

  function edit(lines: LineDraft[]) {
    const next: WorkloadDraft = { lines };
    commit(next);
    if (submitted) applyValidation(validateDraft(next));
  }

  function updateLine(id: string, patch: Partial<LineValues>) {
    const model = MODELS.find((item) => item.id === patch.modelId);
    edit(
      draft.lines.map((line) =>
        line.id === id
          ? ({
              ...line,
              ...patch,
              provider: model?.provider ?? line.provider,
            } as LineDraft)
          : line,
      ),
    );
  }

  function addLine() {
    if (draft.lines.length >= MAX_LINES) return;
    const id = nextLineId(draft.lines);
    edit([...draft.lines, createLineDraft(id, draft.lines.length)]);
    window.requestAnimationFrame(() => {
      document.getElementById(fieldDomId(id, "label"))?.focus();
    });
  }

  function removeLine(id: string) {
    if (draft.lines.length <= MIN_LINES) return;
    edit(draft.lines.filter((line) => line.id !== id));
  }

  function resetDraft() {
    commit(createDefaultDraft());
    clearValidation();
    setIntakeNotice(null);
  }

  /** Save, then open results. Explains itself on the form if storage is blocked. */
  function openResults(next: WorkloadDraft): boolean {
    const ok = commit(next);
    if (!ok) {
      setFormErrors([STORAGE_BLOCKED]);
      return false;
    }
    clearValidation();
    setIntakeNotice(null);
    router.push("/results");
    return true;
  }

  function loadExample(example: WorkloadExample) {
    const ok = openResults({
      lines: example.draft.lines.map((line) => ({ ...line })),
    });
    if (!ok) showMode("numbers");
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
    openResults(draft);
  }

  /** Accept a reviewed AI extraction, re-iding lines so "Add" keeps working. */
  function applyIntake(extracted: WorkloadDraft): boolean {
    return openResults({
      lines: extracted.lines.map((line, index) => ({
        ...line,
        id: `line-${index + 1}`,
      })),
    });
  }

  /** AI unavailable: say why on the form, which always works. */
  function fallBackToForm(message: string) {
    setIntakeNotice(message);
    showMode("numbers");
    window.requestAnimationFrame(() => {
      document.getElementById("numbers")?.focus();
    });
  }

  const fieldErrorCount = Object.values(errors).reduce(
    (count, lineErrors) => count + Object.keys(lineErrors).length,
    0,
  );
  const tabClass = (selected: boolean) =>
    `min-h-10 rounded-full px-4 text-[15px] transition-colors ${
      selected
        ? "bg-canvas font-medium text-ink shadow-sm"
        : "text-ink-soft hover:text-ink"
    }`;

  return (
    <div>
      <div className="flex justify-center">
        <div
          role="group"
          aria-label="How to enter your workload"
          className="inline-flex rounded-full bg-surface p-1"
        >
          <button
            type="button"
            aria-pressed={!numbersMode}
            onClick={() => showMode("describe")}
            className={tabClass(!numbersMode)}
          >
            Describe it
          </button>
          <button
            type="button"
            aria-pressed={numbersMode}
            onClick={() => showMode("numbers")}
            className={tabClass(numbersMode)}
          >
            Enter numbers
          </button>
        </div>
      </div>

      {/* Both stay mounted so switching never loses what was typed. */}
      <div hidden={numbersMode} className="mt-6">
        <IntakeAssistant onConfirm={applyIntake} onFallback={fallBackToForm}>
          <div className="mt-6 text-center">
            <h2 className="text-sm text-ink-soft">Or open an example</h2>
            <ul className="mt-2.5 flex flex-wrap justify-center gap-2">
              {EXAMPLE_WORKLOADS.map((example) => (
                <li key={example.id}>
                  <button
                    type="button"
                    title={example.summary}
                    onClick={() => loadExample(example)}
                    className="min-h-11 rounded-full border border-line px-4 text-[15px] text-ink transition-colors hover:border-line-strong hover:bg-surface"
                  >
                    {example.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </IntakeAssistant>
      </div>

      <form
        hidden={!numbersMode}
        noValidate
        id="numbers"
        tabIndex={-1}
        onSubmit={handleSubmit}
        aria-label="Workload details"
        className="mt-6 scroll-mt-6 rounded-3xl border border-line p-5 text-left focus:outline-none sm:p-8"
      >
        {intakeNotice ? (
          <p
            role="alert"
            className="mb-6 rounded-xl bg-surface px-4 py-3 text-[15px] text-ink"
          >
            {intakeNotice}
          </p>
        ) : null}
        {fieldErrorCount + formErrors.length > 0 ? (
          <div
            role="alert"
            className="mb-6 rounded-xl bg-danger-soft px-4 py-3 text-[15px] text-danger"
          >
            {fieldErrorCount > 0 ? (
              <p>
                Check {fieldErrorCount} highlighted{" "}
                {fieldErrorCount === 1 ? "field" : "fields"}.
              </p>
            ) : null}
            {formErrors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </div>
        ) : storageBlocked ? (
          <p
            role="status"
            className="mb-6 rounded-xl bg-surface px-4 py-3 text-[15px] text-ink"
          >
            This browser blocks local saving, so your entries may not survive a
            reload.
          </p>
        ) : null}

        <div className="divide-y divide-line">
          {draft.lines.map((line, index) => (
            <LineFields
              key={line.id}
              legend={`Workload ${index + 1}`}
              values={line}
              errors={errors[line.id] ?? {}}
              fieldId={(field) => fieldDomId(line.id, field)}
              onChange={(patch) => updateLine(line.id, patch)}
              onRemove={
                draft.lines.length > MIN_LINES
                  ? () => removeLine(line.id)
                  : undefined
              }
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <button
            type="button"
            onClick={addLine}
            disabled={draft.lines.length >= MAX_LINES}
            className={`${quietButton} -ml-2`}
          >
            <PlusIcon />
            Add another workload
          </button>
          <button
            type="button"
            onClick={resetDraft}
            className={`${quietButton} -mr-2`}
          >
            Reset
          </button>
        </div>

        <div className="sticky bottom-3 mt-4 flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-3 pl-4 sm:p-4 sm:pl-5">
          <p>
            <span className="block text-sm text-ink-soft">
              Your bill today
            </span>
            <span className="text-lg font-semibold tabular-nums tracking-tight sm:text-xl">
              {bill == null ? "–" : formatUsd(bill)}
            </span>
            <span className="hidden text-sm text-ink-soft sm:inline">
              {" "}
              a month
            </span>
          </p>
          <button type="submit" className={primaryButton}>
            See my savings
          </button>
        </div>
      </form>
    </div>
  );
}
