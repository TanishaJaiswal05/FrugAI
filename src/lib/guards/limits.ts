/** Abuse-protection settings. Document the reasoning in ARCHITECTURE.md. */
export const LIMITS = {
  /** Max characters of plain-English workload description sent to the LLM. */
  maxIntakeChars: 1500,
  /**
   * Max tokens the LLM may generate for one intake call. Includes hidden
   * reasoning tokens on reasoning models, so it covers reasoning plus the JSON.
   */
  maxOutputTokens: 2048,
  /** LLM request timeout before falling back to the manual form. */
  llmTimeoutMs: 15_000,
  /** Per-IP rate limits. */
  intakePerIpPerHour: 10,
  leadPerIpPerHour: 5,
  /** Creating shareable report snapshots is cheap but writes to Supabase. */
  reportPerIpPerHour: 20,
  /**
   * Hard daily spend cap on the LLM key, in USD. Kept well under the $5/day
   * requirement. When reached, /api/intake answers "paused" and the UI
   * switches to the manual form. This is a code constant on purpose: an env
   * var could be raised by mistake, and the cap must not be configurable up.
   */
  dailyLlmBudgetUsd: 3,
  /**
   * TTL for a spend reservation. Long enough to outlive the LLM timeout and
   * reconciliation; short enough that a crashed request stops holding budget
   * for the rest of the day. The daily counter itself expires after 48h.
   */
  llmReservationTtlSeconds: 3_600,
} as const;
