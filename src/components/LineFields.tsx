"use client";

import { useState } from "react";
import { fieldLabel, inputClass } from "@/components/ui";
import type { ReviewField, ReviewLine } from "@/lib/intake/review";
import { MODELS } from "@/lib/pricing/models";
import { PROVIDERS, QUALITY_REQUIREMENTS, TASK_TYPES } from "@/lib/types";
import type { LineFieldErrors } from "@/lib/workload/form";
import {
  PROVIDER_LABELS,
  QUALITY_OPTION_LABELS,
  TASK_OPTION_LABELS,
  formatInteger,
} from "@/lib/workload/labels";

/** The editable values of one workload, shared by the form and AI review. */
export type LineValues = Pick<ReviewLine, ReviewField>;

/** Where a value came from, when it was not typed by the visitor. */
export interface FieldTag {
  text: string;
  hint?: string;
  urgent?: boolean;
}

interface LineFieldsProps {
  values: LineValues;
  errors: LineFieldErrors;
  tags?: Partial<Record<ReviewField, FieldTag>>;
  fieldId: (field: ReviewField) => string;
  onChange: (patch: Partial<LineValues>) => void;
  /** Accessible name for this group of fields. */
  legend: string;
  onRemove?: () => void;
}

function Tag({ tag }: { tag: FieldTag }) {
  return (
    <span
      title={tag.hint}
      className={`rounded px-1.5 py-0.5 text-xs font-medium ${
        tag.urgent ? "bg-danger-soft text-danger" : "bg-surface text-ink-soft"
      }`}
    >
      {tag.text}
    </span>
  );
}

/** Shows 100,000 at rest and the raw digits while typing. */
function NumberInput({
  value,
  onValue,
  ...props
}: {
  id: string;
  value: string;
  onValue: (value: string) => void;
  inputMode: "numeric" | "decimal";
  className: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}) {
  const [editing, setEditing] = useState(false);
  const shown =
    !editing && /^\d+$/.test(value) ? formatInteger(Number(value)) : value;
  return (
    <input
      {...props}
      type="text"
      autoComplete="off"
      value={shown}
      onFocus={() => setEditing(true)}
      onBlur={() => setEditing(false)}
      onChange={(event) => onValue(event.target.value.replace(/[,\s]/g, ""))}
    />
  );
}

export default function LineFields({
  values,
  errors,
  tags = {},
  fieldId,
  onChange,
  legend,
  onRemove,
}: LineFieldsProps) {
  const errorId = (field: ReviewField) => `${fieldId(field)}-error`;
  const hintId = (field: ReviewField) => `${fieldId(field)}-hint`;
  const hasProblem = (field: ReviewField) =>
    !!errors[field] || !!tags[field]?.urgent;

  function aria(field: ReviewField) {
    const describedBy = [
      tags[field]?.hint ? hintId(field) : null,
      errors[field] ? errorId(field) : null,
    ]
      .filter(Boolean)
      .join(" ");
    return {
      id: fieldId(field),
      "aria-invalid": hasProblem(field) ? (true as const) : undefined,
      "aria-describedby": describedBy || undefined,
    };
  }

  /** Tag beside the label, plus its explanation for screen readers. */
  function renderTag(field: ReviewField) {
    const tag = tags[field];
    if (!tag) return null;
    return (
      <>
        <Tag tag={tag} />
        {tag.hint ? (
          <span id={hintId(field)} className="sr-only">
            {tag.hint}
          </span>
        ) : null}
      </>
    );
  }

  function renderError(field: ReviewField) {
    return errors[field] ? (
      <p id={errorId(field)} className="mt-1.5 text-sm text-danger">
        {errors[field]}
      </p>
    ) : null;
  }

  function renderLabel(field: ReviewField, text: string) {
    return (
      <div className="mb-1.5 flex min-h-6 items-center gap-2">
        <label htmlFor={fieldId(field)} className={fieldLabel}>
          {text}
        </label>
        {renderTag(field)}
      </div>
    );
  }

  function renderNumber(
    field: "requestsPerMonth" | "avgInputTokens" | "avgOutputTokens",
    text: string,
  ) {
    return (
      <div>
        {renderLabel(field, text)}
        <NumberInput
          {...aria(field)}
          inputMode="numeric"
          value={values[field]}
          onValue={(value) => onChange({ [field]: value })}
          className={inputClass(hasProblem(field), "tabular-nums")}
        />
        {renderError(field)}
      </div>
    );
  }

  function renderShare(
    field: "repeatedPrefixShare" | "batchableShare",
    text: string,
    help: string,
  ) {
    const numeric = Number(values[field]);
    const position = Number.isFinite(numeric)
      ? Math.min(100, Math.max(0, numeric))
      : 0;
    return (
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex min-h-6 flex-wrap items-center gap-2">
              <label htmlFor={fieldId(field)} className={fieldLabel}>
                {text}
              </label>
              {renderTag(field)}
            </div>
            <p className="text-sm text-ink-soft">{help}</p>
          </div>
          <div className="relative w-20 shrink-0">
            <NumberInput
              {...aria(field)}
              inputMode="decimal"
              value={values[field]}
              onValue={(value) => onChange({ [field]: value })}
              className={inputClass(
                hasProblem(field),
                "pr-7 text-right tabular-nums",
              )}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-ink-soft"
            >
              %
            </span>
          </div>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={position}
          aria-label={`${text}, percent`}
          onChange={(event) => onChange({ [field]: event.target.value })}
          className="mt-1 h-6 w-full cursor-pointer accent-ink"
        />
        {renderError(field)}
      </div>
    );
  }

  return (
    <fieldset className="min-w-0 py-7 first:pt-0">
      <legend className="sr-only">{legend}</legend>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor={fieldId("label")} className="sr-only">
            Workload name
          </label>
          <input
            {...aria("label")}
            type="text"
            autoComplete="off"
            placeholder="Name this workload"
            value={values.label}
            onChange={(event) => onChange({ label: event.target.value })}
            className={`min-h-11 w-full rounded-lg border-b bg-transparent text-lg font-semibold tracking-tight transition-colors placeholder:font-normal placeholder:text-ink-soft hover:border-line-strong ${
              hasProblem("label") ? "border-danger" : "border-transparent"
            }`}
          />
          {renderError("label")}
        </div>
        {onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${values.label.trim() || legend}`}
            className="min-h-11 rounded-lg px-2 text-sm text-ink-soft transition-colors hover:text-danger"
          >
            Remove
          </button>
        ) : null}
      </div>

      <div className="mt-3 grid gap-5 sm:grid-cols-2">
        <div>
          {renderLabel("modelId", "Model")}
          <select
            {...aria("modelId")}
            value={values.modelId}
            onChange={(event) => onChange({ modelId: event.target.value })}
            className={inputClass(hasProblem("modelId"), "select")}
          >
            {values.modelId ? null : <option value="">Choose a model</option>}
            {PROVIDERS.map((provider) => (
              <optgroup key={provider} label={PROVIDER_LABELS[provider]}>
                {MODELS.filter((model) => model.provider === provider).map(
                  (model) => (
                    <option key={model.id} value={model.id}>
                      {model.displayName}
                    </option>
                  ),
                )}
              </optgroup>
            ))}
          </select>
          {renderError("modelId")}
        </div>
        <div>
          {renderLabel("taskType", "Task")}
          <select
            {...aria("taskType")}
            value={values.taskType}
            onChange={(event) =>
              onChange({
                taskType: event.target.value as LineValues["taskType"],
              })
            }
            className={inputClass(hasProblem("taskType"), "select")}
          >
            {values.taskType ? null : <option value="">Choose a task</option>}
            {TASK_TYPES.map((task) => (
              <option key={task} value={task}>
                {TASK_OPTION_LABELS[task]}
              </option>
            ))}
          </select>
          {renderError("taskType")}
        </div>
      </div>

      <div className="mt-5 grid items-end gap-5 sm:grid-cols-3">
        {renderNumber("requestsPerMonth", "Requests a month")}
        {renderNumber("avgInputTokens", "Input tokens each")}
        {renderNumber("avgOutputTokens", "Output tokens each")}
      </div>

      <div className="mt-5">
        <div className="mb-1.5 flex min-h-6 items-center gap-2">
          <span id={`${fieldId("quality")}-label`} className={fieldLabel}>
            Quality you need
          </span>
          {renderTag("quality")}
        </div>
        <div
          role="radiogroup"
          aria-labelledby={`${fieldId("quality")}-label`}
          aria-describedby={aria("quality")["aria-describedby"]}
          className={`grid grid-cols-3 rounded-xl bg-surface p-1 ${
            hasProblem("quality") ? "outline outline-danger" : ""
          }`}
        >
          {QUALITY_REQUIREMENTS.map((quality, index) => (
            <label
              key={quality}
              className="flex min-h-10 cursor-pointer items-center justify-center rounded-lg px-2 py-1 text-center text-sm leading-tight text-ink-soft transition-colors hover:text-ink has-checked:bg-canvas has-checked:font-medium has-checked:text-ink has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-save"
            >
              <input
                type="radio"
                id={index === 0 ? fieldId("quality") : undefined}
                name={fieldId("quality")}
                value={quality}
                checked={values.quality === quality}
                onChange={() => onChange({ quality })}
                className="sr-only"
              />
              {QUALITY_OPTION_LABELS[quality]}
            </label>
          ))}
        </div>
        {renderError("quality")}
      </div>

      <div className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {renderShare(
          "repeatedPrefixShare",
          "Repeated prompt",
          "Same text in every request",
        )}
        {renderShare("batchableShare", "Can wait 24 hours", "Not time-sensitive")}
      </div>
    </fieldset>
  );
}
