import { IntakeResponseSchema, type IntakeResponse } from "../schemas";

export type IntakeResult =
  | { ok: true; data: IntakeResponse }
  | { ok: false; reason: "invalid_json" | "schema_mismatch"; message: string };

/** Strip markdown code fences that models sometimes wrap around JSON. */
function stripFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
}

/**
 * Turn raw LLM text into validated intake data, or a typed failure.
 * Any failure means the UI falls back to the manual form.
 */
export function parseIntakeOutput(raw: string): IntakeResult {
  let json: unknown;
  try {
    json = JSON.parse(stripFences(raw));
  } catch {
    return {
      ok: false,
      reason: "invalid_json",
      message: "The AI response was not valid JSON.",
    };
  }
  const parsed = IntakeResponseSchema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      reason: "schema_mismatch",
      message: parsed.error.issues
        .slice(0, 3)
        .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
        .join("; "),
    };
  }
  return { ok: true, data: parsed.data };
}
