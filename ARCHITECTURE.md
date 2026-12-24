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
  CAP -->|reserved| LLM[LLM: JSON output, 15s timeout, max 2048 tokens; route maxDuration 30s]
  LLM --> V[Zod validation + deterministic post-processing]
  V -->|ok| R[Review and edit screen: inferred badges, needs-input]
  V -->|fail / timeout / Redis down / unconfigured| F
  R -->|confirm| E[Cost engine: deterministic]
  F --> E
  E --> P[Results page]
  P -->|POST /api/reports| R1[Guard: 16 KiB cap, 20/IP/h Redis limit, strict workload schema]
  P -->|POST /api/leads| L1[Guard: 16 KiB cap, 5/IP/h Redis limit, strict lead schema, server recompute]
  R1 --> S[(Supabase Postgres: reports, leads; RLS, server-only service role)]
  L1 -->|ensure report exists, then insert lead| S
  L1 --> M[Resend confirmation email linking /report/<id>, best effort after save]
  S --> O[/report/[id] page + dynamic OG image/]
  O --> X[src/proxy.ts existence check: real 404 for bad or missing ids]
```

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
   `/chat/completions` endpoint with a 2048-token output cap
   (`LIMITS.maxOutputTokens`), JSON mode where supported, and a 15-second `AbortController` timeout. Neither the key nor the user's text is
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
   input" badge. "Fill blanks with typical values" (`fillTypicalValues`,
   deterministic) can fill blank token counts, marked "Assumed", and sets
   unknown prefix and batch shares to 0% so they cannot create savings.
   Confirmation is blocked until every null field has a decision.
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

## Day 5 data flow: leads, share links and email

Both POST endpoints reuse `src/lib/http/request.ts`: the streamed 16 KiB body
cap (declared `content-length` fast path plus actual bytes read) and
`getClientIp`, which prefers Vercel's `x-vercel-forwarded-for`, then the first
`x-forwarded-for` entry, then `x-real-ip`, then one shared `unknown` bucket.
Both rate limits are fixed-window counters in Upstash Redis and **fail closed**
when Redis is missing or errors.

| Endpoint | Body cap | Per-IP limit | Storage | Email |
|---|---|---|---|---|
| `POST /api/reports` | 16 KiB | 20/hour, scope `report` | Supabase `reports`, required | none |
| `POST /api/leads` | 16 KiB | 5/hour, scope `lead` | Supabase `leads`, required | Resend confirmation, best effort after the row is saved |

### `POST /api/reports` and `/report/[id]`

1. **Guard.** Parse JSON within 16 KiB (400 malformed, 413 too large), apply the
   `report` rate limit (429, or 503 when Redis is unavailable), then validate
   with strict `ReportRequestSchema`: `{ workload: { lines } }` only. Unknown
   keys, bad enums, unknown model ids, duplicate line ids and empty or
   over-limit workloads are rejected with 400.
2. **Store only the workload.** Generate a UUID v4 (re-validated before use) and
   insert `{ id, workload }` into `reports` through PostgREST with the service
   role key and a 5 s timeout. No email, name, company or message field exists
   in the request schema or the `reports` table. Storage failure returns a
   generic 503.
3. **Respond.** `201 { ok: true, id, path: "/report/<id>" }`. The client builds
   the absolute URL from `window.location.origin`, shows the link, and offers
   copy/open actions. The results page lifts the returned id into the lead
   forms so later lead submissions reuse that same report.
4. **Resolve a public link.** `src/proxy.ts` matches `/report/:id` (not the OG
   image route). It rejects malformed ids and ids with no stored row by
   rewriting to `/_not-found` with HTTP 404; if Supabase is unconfigured or
   unreachable it passes through so the page can show an honest unavailable
   state. The check lives in Proxy because Cache Components sends a 200 shell
   before a request-time `notFound()` can run. The page also calls `notFound()`
   as a race fallback.
5. **Project and render.** `loadPublicReport` checks the UUID shape before any
   network call, asks Supabase for only `id,workload,created_at`, and passes
   the row through `toPublicReport`, which whitelists fields and validates the
   workload with `StrictWorkloadSchema`. Extra columns such as contact details
   would be dropped. `PublicReportView` re-runs the deterministic engine from
   the stored workload using the current price list rather than a frozen
   numeric snapshot, and the page says so. Its top-three option cards include
   quality-tier and meets/below-bar badges, matching the private results page.
   Missing/unavailable metadata and pages are marked `noindex`.
6. **OG image.** `src/app/opengraph-image.tsx` prerenders a static 1200×630
   card; `src/app/report/[id]/opengraph-image.tsx` generates a savings-specific
   card via `next/og` for a valid report and a generic fallback card for an
   invalid, missing or unavailable one. Images use inline styles only.

### `POST /api/leads`

1. **Guard and validate.** Same 16 KiB body cap and rate limit (scope `lead`,
   5/hour), then strict `LeadRequestSchema`: `kind` (`meterline`,
   `price_drop` or `save_report`), a trimmed email validated by the shared `isValidEmail`,
   optional name/company/role (up to 100 chars)/monthlyLlmSpendBand (one of
   `under_100`, `100_999`, `1000_9999`, `10000_plus`, `not_sure`)/message/
   reportId (UUID), and a strict workload. Unexpected fields are rejected, so a
   client cannot inject savings numbers. The Meterline form exposes role and
   monthly LLM spend band as optional fields; both are stored in `leads` when
   provided.
2. **Ensure a report, recompute, then store.** If Supabase is not configured,
   return 503 before any write. Reuse the supplied `reportId` when present;
   otherwise generate a UUID v4, validate it, and insert the workload into
   `reports` **before** saving the lead, so the foreign key exists and the
   confirmation email has a real `/report/<id>` link. Recompute the estimate
   from the validated workload with `buildWorkloadReport` and store the
   server-derived baseline, optimized and monthly savings alongside the lead
   in `leads` (insert only; fail closed on error). If report creation fails or
   the generated id is invalid, no lead or email is written.
3. **Email after save.** If Resend is configured (`RESEND_API_KEY` and a
   plausible `EMAIL_FROM`), build a fixed-copy confirmation using the
   server-computed summary, a link to `/report/<id>`, and HTML-escaped user
   fields, then send it with a 5 s timeout. A Resend failure or missing config
   leaves the saved lead intact and returns `201 { ok: true, emailSent: false }`;
   the UI states whether the confirmation email was sent. The app never logs
   or returns provider error bodies or keys.

### Privacy boundary and failure contract

- `reports` holds only `id`, `workload` and `created_at`. `leads` holds contact
  fields (including optional `role` and `monthly_llm_spend_band`) and may
  reference a `report_id`; a report never references a lead. A lead without a
  client-supplied `reportId` causes the server to create a workload-only report
  first. `supabase/schema.sql` enables RLS on both tables with no policies,
  revokes `anon` and `authenticated`, and grants only the needed operations to
  `service_role`; existing databases can add the two lead columns with
  `supabase/alter_leads_role_spend_band.sql`. Only server code uses the service
  role key.
- `POST /api/leads`: 400 validation / 413 body cap / 429 rate limit / 503
  Redis or Supabase missing or failing. A saved lead always returns 201, with
  `emailSent` reflecting the email result.
- `POST /api/reports`: 400 validation / 413 body cap / 429 rate limit / 503
  Redis or Supabase missing or failing.
- `/report/[id]`: 404 through Proxy for malformed or missing ids; a valid id
  when Supabase is missing/unreachable renders the unavailable message with a
  link to the estimator rather than crashing. The OG image route always
  returns a PNG fallback.

### Sharing as the growth loop

A shared report carries its savings in the link preview, offers X and LinkedIn
share links (plain links, no third-party scripts), and leads with a "Price my own
workload" call to action. `robots.txt` and `sitemap.xml` use the same
`readSiteUrl()` as previews and emails, so all public URLs follow one domain
setting. `/results` is `noindex` because its content exists only in the browser.

## Why this stack

- **Next.js App Router + TypeScript strict.** Server Components render the
  read-only public report without shipping storage credentials or contact data
  to the browser; Route Handlers keep the API contracts and guards on the
  server, and `next/og` generates OG/Twitter cards from the same code and price
  data as the page. TypeScript strict keeps the engine, schemas and API
  boundaries typed end to end.
- **Zod.** The same strict schemas validate the manual form, intake output,
  stored rows, request bodies and workload snapshots, rejecting unknown keys
  instead of silently stripping them. Shared limits (`LIMITS`) and labels keep
  client and server behaviour aligned.
- **Supabase Postgres.** Leads and share payloads are small relational rows
  with a clear privacy split and a SQL schema that can be reviewed and locked
  down with RLS. Calling PostgREST with `fetch` avoids a client dependency and
  keeps tests network-free; no Supabase client library ships to the browser.
- **Upstash Redis.** Serverless-friendly HTTP Redis provides atomic Lua scripts
  for the daily LLM budget cap and fixed-window per-IP rate limits without
  keeping a connection pool open in a function.
- **Resend.** A single transactional confirmation email needs one HTTP call;
  wrapping it behind an injectable `EmailClient` keeps provider secrets on the
  server and makes success/failure explicit (`emailSent`).
- **Vercel.** Matches the Next.js runtime, supplies
  `x-vercel-forwarded-for` for trustworthy rate-limit buckets, and hosts the
  dynamic OG image and Route Handlers without separate infrastructure.

## How LLM cost and latency are bounded

All limits live in [`src/lib/guards/limits.ts`](src/lib/guards/limits.ts).
Nothing here depends on the LLM behaving.

| Guard | Value | Where | If it trips |
|---|---|---|---|
| Input length | 1,500 characters (`maxIntakeChars`) | Route, after rate limit | 413, manual fallback; never truncated |
| Request body size | 16 KiB | Route, before JSON parse | 413, manual fallback |
| Per-IP rate limit | 10 per hour (`intakePerIpPerHour`) | Redis Lua, fixed window | 429, manual fallback |
| Max output tokens | 2048 (`maxOutputTokens`, includes hidden reasoning tokens) | `max_completion_tokens` on the OpenAI API and Groq `gpt-oss`; `max_tokens` elsewhere | Provider stops generating |
| Reasoning / temperature | `reasoning_effort: "none"` on the OpenAI API; `reasoning_effort: "low"` on Groq `gpt-oss` (Groq rejects `"none"`); `temperature: 0` elsewhere | Request body | Hidden reasoning cannot use up the output cap |
| LLM timeout | 15 s (`llmTimeoutMs`) | `AbortController` in the client | 504, manual fallback; reservation kept |
| Intake route duration | 30 s (`maxDuration`) | `src/app/api/intake/route.ts` | Leaves 15 s after the LLM timeout for the fallback response to finish |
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
  (for example the output cap being ignored).

**Latency.** A request makes at most one Redis command for the rate limit, one
for the reservation, one LLM call (capped at 15 s) and optionally one reconcile
command (which is skipped on error). Redis commands abort at 2 s. The route
sets `maxDuration = 30` so a 15 s LLM timeout can still return its 504 manual
fallback before the platform kills the function. The manual form is rendered on
the same page and never waits on any of this.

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

Ten thousand reports a day is about 0.12 writes/second on average, comfortably
within one small Postgres instance; each public read is an indexed UUID point
lookup. The pressure points are elsewhere:

- **Storage and retention.** Workload JSON accumulates indefinitely because no
  deletion, expiry or retention job exists yet, and every lead without a
  pre-existing share link now creates its own report row before the lead is
  inserted. Add a retention/takedown path, consider deduplicating lead-created
  reports, and monitor database size before volume grows.
- **Duplicate reads and OG rendering.** A valid share view reads Supabase in
  Proxy and again for the page/metadata loads (wrapped in React `cache()` to
  dedupe within a render scope), and generates a `next/og` PNG per request. At
  high volume, cache the existence/report lookup (keyed by id, invalidated on
  price-list changes) and serve OG images through a CDN/cache layer instead of
  rendering every request.
- **Abuse and quotas.** The fixed-window IP limits (20 reports/hour, 5
  leads/hour) and 16 KiB cap still allow roughly 2× across a window boundary.
  Add bot protection or a captcha on lead creation if spam appears, track 429
  rates, and watch Supabase and Vercel function quotas.
- **Price-list changes.** Because shared reports recompute with current prices,
  a price or tier update changes every shared link at once. That is intentional
  and keeps old links honest, but a price change should be announced in the
  assumption copy and verified against `PRICING_SOURCES.md` before deploy.
