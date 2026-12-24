# Tests

Run all: `npm test` (Vitest). CI runs lint, type-check and tests on every push to `main`.
No test makes a real network call: the LLM, Supabase and Resend clients are
either mocked at their interfaces or given a fake `fetch`, Redis is
`tests/helpers/fakeRedis.ts` (in-memory, commands queued one at a time like
Redis's single-threaded command loop), and lead/report stores are in-memory
fakes.

| File | Covers |
|---|---|
| `tests/engine/cost.test.ts` | Per-million token pricing; monthly input+output cost; zero-request edge case |
| `tests/engine/optimize.test.ts` | Downgrade respects quality tier; caching uses provider cache read/write prices; low-volume cache writes skipped instead of shown as savings; batch applies to batchable share only and uses uncached cost when caching is skipped; lever order and marginal savings sum to total with no double-counting (including a mixed workload with all five levers positive); committed discount applies to any positive remaining bill and is zero on a zero bill; top-3 option costs apply the same caching/batch skip rules as the main engine; efficient setups report ~$0; tier data integrity |
| `tests/engine/selection.test.ts` | Models are chosen on cost after caching and batch, not list price alone; across every model, task and quality bar the plan never costs more than optimising the current model; marginal savings are never negative |
| `tests/site/site.test.ts` | Public URL for link previews and emails: configured HTTPS URL, localhost in development, Vercel production domain when the variable is missing or still localhost |
| `tests/site/metadata.test.ts` | `robots.txt` and `sitemap.xml` use the configured public domain; API routes are disallowed |
| `tests/guards/spend.test.ts` | Reservation under the cap succeeds and is recorded; a reservation that exactly fills the cap passes and the next is refused; reconcile refunds to reported usage; reconcile records actual usage above the reservation and blocks the next reservation; reconcile is idempotent; 10 concurrent reservations cannot exceed the cap; separate counter per UTC day; Redis failure propagates so the route can fail closed |
| `tests/guards/rateLimit.test.ts` | Allows exactly the limit then blocks; separate buckets per IP and scope; Redis failure propagates so the route can fail closed |
| `tests/intake/config.test.ts` | Complete env config parsed and trailing slash stripped; missing key, model, price, source URL or check date returns null (AI off); zero/negative/malformed prices rejected; pricing source URL must be HTTPS and check date must be a real calendar date; HTTPS required for the LLM base URL except localhost; default base URL; `LLM_RESPONSE_FORMAT=none` omits JSON mode |
| `tests/intake/budget.test.ts` | Input-token estimate uses UTF-8 byte length + 32 framing tokens and covers dense scripts/emoji; worst-case reservation includes estimated input plus the full `LIMITS.maxOutputTokens`; reported usage priced in micro-USD |
| `tests/intake/validate.test.ts` | Valid JSON accepted, including fenced JSON and an all-null line; non-JSON rejected; wrong enum, share outside 0–1, negative numbers rejected; empty lines array rejected; more than 10 lines rejected; unexpected extra fields on a line or the response rejected by strict schemas; `inferred` containing an unknown field name rejected |
| `tests/intake/resolve.test.ts` | Model-name resolution: exact ids, display-name case/spacing variants, provider prefix, parenthetical suffix, unique prefix; ambiguous family → null; `GPT-4-class` and unknown names → null; clamping of requests/tokens/shares; label trim/truncate; `inferred` deduplicated and null fields dropped |
| `tests/intake/prompt.test.ts` | System prompt lists every task type, quality value, inferred field and known model id; says null over guesses and never invent an id; treats the description as data and ignores injection; contains no prices or cost maths; user message is delimited and description never enters the system prompt; literal delimiter text is neutralised; "nightly"/"every night" are daily totals, and the worked example's monthly volume equals its per-night figure x30 and is marked inferred |
| `tests/intake/client.test.ts` | Request shape (model, `temperature: 0`, `max_tokens`, or `max_completion_tokens` with reasoning off on the OpenAI API and at `low` effort for Groq `gpt-oss`, `response_format`, system+user messages); usage parsed; missing usage → null; JSON mode can be turned off; non-2xx → generic `LlmError` with no key or provider body in the message; malformed payload rejected; `AbortController` timeout fires at `LIMITS.llmTimeoutMs` (fake timers, no network) |
| `tests/intake/review.test.ts` | Null intake values become empty strings and shares become percentages; missing-field list drives "Needs input" and flags a cleared label; provider derived from the chosen model; a complete review converts to a draft the shared validator accepts; typical values fill only blank token and share fields, are marked assumed, need a task type and are safe to apply twice; DOM ids namespaced away from the manual form |
| `tests/intake/route.test.ts` | `/api/intake` exports a `maxDuration` with headroom beyond the 15 s LLM timeout so the manual fallback can finish |
| `tests/intake/handler.test.ts` | Route handler with mocked LLM + limiter: success path returns resolved lines and reconciles spend; missing usage keeps the reservation; reported usage above the reservation is recorded in full and pauses the next call; LLM timeout → 504 manual fallback; non-JSON → 502; schema mismatch → 502; cap reached → 503 `paused` with zero LLM calls; rate limit after 10 calls → 429; `x-forwarded-for` first entry is the bucket key and other IPs are unaffected; Redis down → 503; Redis null → 503; missing LLM/pricing → 503; over-length input → 413; oversized declared body → 413; streamed byte cap → 413 with missing or understated `content-length`; missing/empty/non-string/non-JSON body → 400; prompt-injection description still yields schema-valid output, and a derailed injection output falls back cleanly; IP derivation (preferred `x-vercel-forwarded-for`, first XFF, port stripping, bracketed IPv6, `x-real-ip`, unknown bucket) |
| `tests/workload/form.test.ts` | Drafts validated with the shared Zod schemas: default and all examples valid; percent inputs convert to 0..1 shares; inline errors for blank, non-integer, out-of-range and over-long inputs; unknown/wrong-provider models and bad enums rejected; 1–10 line limit and duplicate ids; first-invalid-field helper for focus |
| `tests/workload/storage.test.ts` | Versioned localStorage envelope round-trip; corrupted, missing, outdated, stale-model, provider-mismatch and duplicate-id data fall back to null; in-progress drafts with blank fields still restore; SSR guard returns null and blocked reads/writes fail quietly |
| `tests/workload/cents.test.ts` | Display rounding: lever bars are allocated to whole cents so they add up to the shown total (a case that rounded to $1,076.87 against $1,076.86 now matches); each bar moves at most one cent; already-matching and empty inputs unchanged |
| `tests/workload/report.test.ts` | Hand-checked default report ($900 -> $177.27, lever sum equals total); deterministic routing/downgrade/keep reasons and recommended changes; top-3 model options with price, tier and trade-off text; lever chart text alternative; honesty bands at $1/$50/$1,000; assumption lines include 20% committed, 70/30 routing, cache write share, check date and exclusions; USD/date/tier formatting |
| `tests/workload/share.test.ts` | Share text states the modelled saving, makes no savings claim under $50/month, and encodes the report URL for X and LinkedIn |
| `tests/leads/handler.test.ts` | `POST /api/leads` with fake Redis/store/email: saved report stores optional company details on the lead only and emails the report link; price-drop lead creates a public report before the lead row, stores engine-computed savings and emails a `/report/<id>` link; Meterline lead stores name/company/role/monthly LLM spend band and escapes HTML, reusing an existing report id without creating another report; invalid role/spend band rejected; Resend failure keeps the saved lead with `emailSent: false`; missing email config still saves; Supabase missing/error or invalid generated report id returns 503 and sends no email; rate limit after 5 leads per IP and Redis fail-closed; extra/invalid fields and client-supplied savings rejected; 16 KiB cap and malformed JSON; `x-vercel-forwarded-for` bucket priority |
| `tests/leads/email.test.ts` | HTML escaping; saved-report email with savings and link; price-drop confirmation subject, summary, `/report/<id>` link and truthful "automated alerts are not live yet" disclaimer; Meterline confirmation with note, company, `/report/<id>` link and 20% committed assumption; untrusted fields escaped in HTML |
| `tests/reports/handler.test.ts` | `POST /api/reports`: stores only the validated workload under a UUID and returns its path; rejects unknown models, extra keys and oversized bodies; rate limit after 20 per IP; fail-closed without Redis/storage; invalid generated id refused |
| `tests/reports/public.test.ts` | Public report projection whitelists id/workload/createdAt even when a row carries email/company/name; rejects invalid ids, unknown models and extra workload keys; loader returns not_found for malformed ids without touching storage, unavailable when unconfigured or on storage errors, and rejects malformed rows |
| `tests/reports/public-view.test.ts` | Server-rendered public report shows quality-tier and meets/below-bar badges for each option and states when a routed model is below the quality bar; the bill waterfall's cuts subtract from today's bill to exactly the final bill |
| `tests/reports/proxy.test.ts` | Report proxy rewrites malformed ids to a 404 `/_not-found` without loading storage; rewrites missing reports to a 404; lets existing and unavailable reports pass through to the page |
| `tests/supabase/client.test.ts` | Supabase config parsing (trim, trailing slash, missing key, HTTPS-only except localhost); REST inserts for reports and leads carry service-role headers, snake_case columns (including `role` and `monthly_llm_spend_band` when provided) and omitted optionals; report fetch selects only public columns; empty result returns null; malformed rows/HTTP errors become generic `SupabaseError` without leaking key or response body; abort maps to a timeout error |
| `tests/email/resend.test.ts` | Resend config parsing and sender validation (display name, missing values, CRLF rejection); single-recipient POST payload/auth header; generic error without key or recipient; malformed response rejected; timeout abort |

**Current suite:** 29 files, 203 tests. The table above lists what each file covers. `npm run build` is run manually here; CI runs lint, type-check and tests.

**Fake Redis caveat:** `tests/helpers/fakeRedis.ts` re-implements the three Lua
scripts (`RESERVE_SCRIPT`, `RECONCILE_SCRIPT`, `RATE_LIMIT_SCRIPT`) in JS with
serialized execution. The tests prove the callers pass the right keys/args and
that the cap invariant holds under concurrency at the command level. The Lua
scripts themselves are **VERIFY BY HAND**: run one reserve/reconcile/rate-limit
round trip against a real Upstash database before deploying.

**Not covered by automated tests (VERIFY BY HAND):** the intake model's real
output quality against the prompt (including the "GPT-4-class" example),
provider JSON-mode compatibility, the actual HTTP round trip to the LLM,
Upstash, Supabase and Resend, the browser review/confirm and share/lead flows,
and the deployed Vercel function timeout vs the 15 s LLM timeout. Also verify
by hand: running `supabase/schema.sql` on a new project (tables, constraints,
RLS with no public policies, service-role grants) and
`supabase/alter_leads_role_spend_band.sql` on an existing table, a real
insert/fetch round trip, Resend sender/domain verification and deliverability,
the proxy + page 404/200 behaviour against a real Supabase row, and OG/Twitter
card previews on the deployed URL.

## Live site check (2026-12-24)

Run by Claude Code against https://frugai.shop with a headless browser script
and direct API requests. This is a one-off manual check, not part of CI.

| Area | Result |
|---|---|
| Pages | `/`, `/results`, `robots.txt`, `sitemap.xml` and the OG image return 200; unknown pages and missing reports return 404; `www` and `http` redirect to `https://frugai.shop` |
| AI intake | Description to review to results works; Inferred, Assumed and Needs input tags show; an incomplete review is blocked |
| Manual form | Live bill, validation, 10-workload limit, remove, reset and draft after reload work |
| Results | All four examples match the engine; email, price-drop and Meterline options appear at the right savings level |
| Share, email, Meterline, price drop | Each saved to the real database (201) and the page reported a confirmation email sent, using Resend's test inbox |
| Public report | Opens in a clean browser, contains no contact details and has its own OG image |
| API validation | Malformed JSON and invalid leads or reports return 400; a 1,501-character description returns 413; GET returns 405 |
| Accessibility | axe: 0 violations on home, form, review, results, dialogs and the public report; no sideways scrolling at 375px |
| Lighthouse mobile, `/` | Performance 100, Accessibility 100, Best Practices 100, SEO 100 |

Not checked live: reaching the rate limits or the daily spend cap, delivery to
a real inbox, and Supabase row-level security.

<!-- Minimum 8 tests: at least 5 on the cost engine (one MUST prove levers aren't double-counted) and at least 2 on LLM-output validation. Add each new test file here. -->
