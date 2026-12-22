# Architecture

## System diagram
```mermaid
flowchart LR
  U[Visitor] --> F[Next.js UI: manual workload form]
  U -->|plain English| I[/POST /api/intake/]
  I --> BP[Parse body: string, non-empty, max 16 KiB]
  BP --> RL[Per-IP rate limit: Upstash Redis]
  RL --> LEN[Max 1,500 characters: reject, never truncate]
  LEN --> CAP[Daily cap: atomic reserve of worst-case cost]
  CAP -->|would exceed cap| PAUSED[503 paused: manual fallback]
  CAP -->|reserved| LLM[LLM: JSON output, 15s timeout, max 800 tokens]
  LLM --> V[Zod validation + deterministic post-processing]
  V -->|ok| R[Review and edit screen: inferred badges, needs-input]
  V -->|fail / timeout / Redis down / unconfigured| F
  R -->|confirm| E[Cost engine: deterministic]
  F --> E
  E --> P[Results page]
  P --> S[(Supabase: reports, leads)]
  P --> M[Resend email]
  S --> O[/report/id + OG image/]
```
<!-- TODO: refine as you build. Day 5 adds leads, email, share URL and OG image. -->

## Data flow: plain-English input to final report

1. **Describe.** On the home page the visitor types a plain-English
   description in `IntakeAssistant` (client component inside `WorkloadForm`).
   A visible counter tracks `LIMITS.maxIntakeChars` (1,500). The text stays in
   component state only; it is never written to localStorage or logged.
2. **Submit.** The browser sends `POST /api/intake` with
   `{ description: string }`. Nothing else is sent: no identifiers, no
   prices, no cost fields.
3. **Guards, in this order** (`src/lib/intake/handler.ts`):
   1. Reject a body over 16 KiB before parsing it when `content-length`
      declares it, and enforce the same 16 KiB cap on the bytes actually read
      (covering chunked, missing or understated headers). Parse JSON; reject a
      missing, empty, whitespace-only or non-string `description` (400).
   2. Per-IP rate limit in Redis, 10 calls per hour (`LIMITS.intakePerIpPerHour`).
      The IP is the first `x-vercel-forwarded-for` entry when present (set by
      Vercel and preserved behind a proxy in front of Vercel), then the first
      `x-forwarded-for` entry, then `x-real-ip`; values are validated with
      `node:net`. Missing or malformed values share one `unknown` bucket. Redis
      missing or erroring means **fail closed** (503).
   3. Reject descriptions over 1,500 characters (413). The text is never
      truncated silently.
   4. Check that the LLM, its verified pricing and Redis are configured. If
      not, return 503 and never call the LLM.
   5. **Reserve** the worst-case cost of the call against the daily cap with an
      atomic Lua script (see below). If the reservation does not fit, return
      503 `paused: true` without calling the LLM.
4. **LLM call.** `src/lib/intake/client.ts` sends the system prompt (from
   `prompt.ts`) and the delimited description to an OpenAI-compatible
   `/chat/completions` endpoint with `temperature: 0`,
   `max_tokens: LIMITS.maxOutputTokens` (800), JSON mode where supported, and a
   15-second `AbortController` timeout. Neither the key nor the user's text is
   ever logged. Prices are never sent.
5. **Reconcile.** If the provider reports `usage`, the reservation is replaced
   by the actual cost (input tokens × input price + output tokens × output
   price) in the same micro-USD counter. If actual usage exceeds the
   reservation, the full actual cost is charged too (the counter may go over
   the cap, which blocks further calls), so real provider spend is never
   under-counted. If usage is missing or the call failed, the worst-case
   reservation stays counted.
6. **Validate and post-process.** `parseIntakeOutput` strips optional code
   fences, parses JSON and validates with `IntakeResponseSchema`. Then
   `postProcessIntake` resolves model names to known ids (unknown → `null`),
   clamps numbers and shares, trims/truncates labels and filters `inferred`.
   Any parse or schema failure returns `{ ok: false, fallback: "manual",
   message }` (502).
7. **Respond.** Success is `200 { ok: true, lines }`. Every failure is
   `{ ok: false, fallback: "manual", message, paused? }` with a plain-English
   message and one of 400/413/429/502/503/504. The client validates the shape
   again with `IntakeResponseSchema`.
8. **Review.** `IntakeAssistant` renders every extracted line as editable
   fields. Values the model listed in `inferred` carry an "Inferred" badge and
   a short explanation; values that are `null` render empty with a "Needs
   input" badge. Confirmation is blocked until every null field has a decision.
   **No cost is calculated yet.**
9. **Confirm.** `reviewToDraft` converts the edited lines into the same
   `WorkloadDraft` the manual form uses, and `validateDraft` (the shared Zod
   rules) runs. On success `WorkloadForm.applyIntake` re-ids the lines
   (`line-1…`), persists the draft with `saveStoredDraft`, and navigates to
   `/results`.
10. **Results.** `ResultsView` loads the saved draft and runs the deterministic
    cost engine (`src/lib/engine/`). The engine, tiers and recommendations
    never call an LLM and never see the description.
11. **Failure path.** On any failure the message is announced (`role="alert"`),
    the typed description stays in the textarea, and focus moves to the manual
    form (`#manual-workload-form`), which is fully functional with AI off.

## Why this stack
<!-- TODO: Next.js + TypeScript, Supabase, Upstash, Resend, Zod. Justify each. -->

## How LLM cost and latency are bounded

All limits live in [`src/lib/guards/limits.ts`](src/lib/guards/limits.ts).
Nothing here depends on the LLM behaving.

| Guard | Value | Where | If it trips |
|---|---|---|---|
| Input length | 1,500 characters (`maxIntakeChars`) | Route, after rate limit | 413, manual fallback; never truncated |
| Request body size | 16 KiB | Route, before JSON parse | 413, manual fallback |
| Per-IP rate limit | 10 per hour (`intakePerIpPerHour`) | Redis Lua, fixed window | 429, manual fallback |
| Max output tokens | 800 (`maxOutputTokens`) | `max_tokens` in the request | Provider stops generating |
| Temperature | 0 | Request body | Less variance, shorter effective output |
| LLM timeout | 15 s (`llmTimeoutMs`) | `AbortController` in the client | 504, manual fallback; reservation kept |
| Redis timeout | 2 s | `AbortSignal.timeout` in the REST client | Treated as Redis down; fail closed |
| Daily spend cap | $3 (`dailyLlmBudgetUsd`) | Redis Lua reservation before the call | 503 `paused`, no LLM call |
| Missing verified pricing | AI off | `readIntakeConfig` | 503, manual fallback |
| Missing Redis or LLM key | AI off | Route | 503, manual fallback |

**Why reservation instead of post-hoc counting.** Counting after the call
leaves a window where many concurrent requests all pass the check and then all
spend. The route reserves the *worst case* first, inside one atomic Lua script:

```text
estimate input tokens  = UTF-8 byte length of (system prompt + user text) + 32
reserve (micro-USD)    = ceil(est_input_tokens * input_price_per_Mtok
                            + maxOutputTokens  * output_price_per_Mtok)
cap                    = 3 * 1,000,000 micro-USD
allow only if spent + reserve <= cap, then INCRBY spent and SET reservation
```

- Byte-level BPE tokenizers cannot emit more tokens than there are UTF-8 bytes
  in the text, so the byte-length estimate covers English, code, dense
  non-English scripts and emoji. It deliberately over-reserves for plain
  English (roughly 3–4×) so the reservation is a ceiling, not an average.
- Micro-USD integers avoid floating-point drift and make the maths auditable:
  tokens × price-per-million-tokens is exactly the cost in micro-USD.
- Reservations are reconciled to reported usage afterwards. If reported usage
  exceeds the reservation, the difference is charged too; the counter can then
  exceed the cap, which blocks all further reservations rather than hiding real
  spend. A crashed request leaves its reservation counted until the reservation
  key expires; the daily counter itself lives 48 hours and is keyed by UTC
  date, so a new day starts at zero.
- Concurrent requests are serialised by Redis executing each script atomically,
  so they cannot jointly overshoot. The cap is global across all visitors, not
  per visitor.
- The cap is a code constant, not an env var, so a misconfigured environment
  cannot raise it.
- The cap is only as accurate as the per-token prices in env. Those must be
  copied from the provider's official pricing page with its URL and check date;
  until all four values are present (and the URL is HTTPS with a real calendar
  date), AI intake stays off. A provider-side hard budget limit is still the
  recommended backstop against misconfigured prices or provider billing quirks
  (for example `max_tokens` being ignored).

**Latency.** A request makes at most one Redis command for the rate limit, one
for the reservation, one LLM call (capped at 15 s) and optionally one reconcile
command (which is skipped on error). Redis commands abort at 2 s. The manual
form is rendered on the same page and never waits on any of this.

**What is not bounded.** The rate limiter is a fixed window, so a burst across
a window boundary can reach roughly 2× the hourly limit. That is acceptable
because the daily cap is the hard financial guard. On Vercel,
`x-vercel-forwarded-for` is preferred because the platform sets it and it
survives a proxy placed in front of Vercel; `x-forwarded-for` is only a
fallback, and outside Vercel the deployment must supply its own trusted proxy
or clients could spoof it for fresh rate-limit buckets (the daily cap still
applies). Both are recorded in `BUILD_LOG.md` assumptions.

### What happens when the cap is hit

- `reserveSpend` returns `null` and **no LLM request is made**.
- `/api/intake` responds `503` with
  `{ ok: false, fallback: "manual", paused: true, message: "AI intake is paused
  for today to stay inside this free tool's budget. The manual form below
  works the same way." }`.
- The intake panel shows that message in an amber alert, changes the submit
  button to "AI paused today" (disabled), offers "Go to the manual form", and
  moves focus to the manual form. The visitor's typed text stays in the
  textarea.
- The manual form, examples, results page and cost engine are unaffected:
  the app works fully with AI paused or unconfigured.
- The counter resets at 00:00 UTC when the date-keyed spend key changes.
- A single request whose worst-case reservation cannot fit in the remaining
  budget takes the same paused path.

## What changes at 10,000 reports a day
<!-- TODO -->
