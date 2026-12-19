/** Abuse-protection settings. Document the reasoning in ARCHITECTURE.md. */
export const LIMITS = {
  /** Max characters of plain-English workload description sent to the LLM. */
  maxIntakeChars: 1500,
  /** Max tokens the LLM may generate for one intake call. */
  maxOutputTokens: 800,
  /** LLM request timeout before falling back to the manual form. */
  llmTimeoutMs: 15_000,
  /** Per-IP rate limits. */
  intakePerIpPerHour: 10,
  leadPerIpPerHour: 5,
  /**
   * Hard daily spend cap on the LLM key, in USD. Kept well under the $5/day
   * requirement. When reached, /api/intake answers "paused" and the UI
   * switches to the manual form.
   */
  dailyLlmBudgetUsd: 3,
} as const;
