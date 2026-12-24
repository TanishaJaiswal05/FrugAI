/** Shared control styles, so every page uses the same few shapes. */

const button =
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium transition-colors disabled:cursor-not-allowed";

export const primaryButton = `${button} bg-ink text-white hover:bg-ink-hover disabled:bg-line disabled:text-ink-soft`;

export const secondaryButton = `${button} border border-line-strong bg-canvas text-ink hover:bg-surface disabled:opacity-50`;

export const quietButton =
  "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[15px] font-medium text-ink-soft transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-50";

export const fieldLabel = "text-sm font-medium text-ink";

export function inputClass(problem = false, extra = ""): string {
  return [
    "min-h-11 w-full rounded-xl border bg-canvas px-3.5 py-2 text-base text-ink transition-colors placeholder:text-ink-soft",
    problem ? "border-danger" : "border-line-strong hover:border-ink-soft",
    extra,
  ].join(" ");
}
