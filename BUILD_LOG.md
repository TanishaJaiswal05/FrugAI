# Build Log

<!-- One entry per day, all 6 days. Day off? Write it anyway with Hours worked: 0 and a one-line reason.
     Write each entry the same evening. Keep this exact format. -->

## Day 1 — 2026-12-18
**Hours worked:** 2
**Shipped today:**
- Brainstormed and explored the problem statement for the LLM Cost Optimizer.
- Defined the initial product direction, core features, and potential optimization strategies.
- Discussed the technical approach and project architecture.
**Learned:**
- Understood the key factors contributing to LLM API costs, including input/output tokens, model selection, caching, and batch processing.
- Explored opportunities for reducing LLM inference costs through intelligent optimization.
**Stuck on:**
- Finalizing the optimization strategy and identifying reliable, official model pricing sources.
**Tomorrow:**
- Set up the Next.js project structure.
- Define types and schemas.
- Start implementing the deterministic cost optimization engine.

## Day 2 — 2026-12-19
**Hours worked:** 3
**Shipped today:**
- Made 3 Git commits:
  1. `chore: scaffold Next.js app with types, schemas and CI`
     - Set up the Next.js application structure.
     - Added shared types, schemas, and CI configuration.
  2. `feat: add model pricing data with sources`
     - Added verified pricing data for 19 models with documented sources.
     - Updated `PRICING_SOURCES.md` and `README.md`.
  3. `feat(engine): add deterministic cost optimizer and model tiers`
     - Implemented a marginal optimization pipeline: downgrade → routing → caching → batch → committed.
     - Added savings calculations designed to sum to the total without double-counting.
     - Added sourced tier placements for 19 models across 6 task types.
     - Implemented tests for optimization ordering, double-counting prevention, cache/batch calculations, and model-tier data integrity.
     - Documented pricing assumptions, model-tier judgments, and test coverage.
**Learned:**
- How to structure a deterministic optimization engine.
- How to calculate marginal savings across multiple optimization strategies without double-counting.
- The importance of model-tier classification and source-backed pricing assumptions.
- How automated tests help maintain the integrity of pricing and optimization logic.
**Stuck on:**
- Verifying model pricing, API model IDs, and provider-specific caching and batch rates against official documentation.
**Tomorrow:**
- Complete official pricing verification for supported providers.
- Validate model-tier placements and pricing assumptions.
- Refine the optimizer using verified pricing data.

## Day 3 — 2026-12-20
**Hours worked:** 4
**Shipped today:**
- Audited the Day 1–2 cost engine and docs; fixed low-volume cache-write accounting that created fake savings and skipped sub-cent lever recommendations. Lint, type-check, 53 tests and production build pass.
- Added the workload estimator flow: a validated 1–10 line form with provider/model filtering, accessible inline errors, localStorage persistence and four one-click examples.
- Added the deterministic results page with current/optimized bills, annual savings, a five-lever marginal chart, per-line reasons and top-three model options, honest savings notices, Meterline CTA placeholder, price-drop signup placeholder and stated assumptions.
- Updated pricing/test documentation and verified the mobile UI with Lighthouse (Performance 87–88, Accessibility 100, Best Practices 100, SEO 100) and 34 headless browser checks.
**Learned:**
- Volume-aware cache write assumptions and a $0.01 minimum saving floor keep micro-workload estimates honest.
- Hydration-safe localStorage needs a clear split between server-rendered defaults and the post-hydration saved draft.
- Small UX details such as focus management, inline error wiring and chart text alternatives matter as much as the pricing math.
**Stuck on:**
- Plain-English AI intake, Meterline lead routing and price-drop email capture are intentionally placeholders for now; production-hosted Lighthouse verification is still pending.
**Tomorrow:**
- Implement Day 4 plain-English LLM intake behind the existing spend cap, rate limits, input limit and manual-form fallback.
- Wire the CTA and email signup to real backends when available.

## Day 4 — 2026-12-21
<!-- Factual sections (commits, tests, build) come from the repo. Hours and the
     reflection bullets are drafted from the build session; edit them to your
     own voice and fill in the real hours. -->
**Hours worked:** 2.5
**Shipped today:**
- Made 6 commits:
  1. `feat(guards): add Upstash REST client, rate limiter and atomic spend cap` — server-only Upstash REST client (no new dependency), 10/IP/hour fixed-window limiter, and a $3/day cap that reserves worst-case micro-USD atomically in Lua before the call and reconciles to reported usage (recording overages rather than clamping them).
  2. `feat(intake): add injectable OpenAI-compatible LLM client and pricing config` — env-configured base URL/key/model, JSON mode (switchable off), temperature 0, 800 max output tokens and a 15s `AbortController` timeout. AI stays off until verified per-token prices, an official source URL and a check date are set.
  3. `feat(intake): add guarded extraction prompt and deterministic post-processing` — schema-shaped prompt with enum and model lists generated from code, null-over-guess rules, `inferred` tracking and injection handling. Model names resolve to known ids in code (unknown → null) and numbers clamp to engine limits.
  4. `feat(api): implement guarded POST /api/intake with manual fallback` — ordered pipeline (parse → rate limit → length → reserve → call → validate), fail-closed on Redis/config errors, failure contract `{ ok:false, fallback:"manual", message }` preserved.
  5. `feat(intake): add review-and-confirm UI for extracted workloads` — character counter, loading/error/paused states, editable review with "Inferred" and "Needs input" badges, and focus management. Costs are calculated only after confirm, then the existing persistence and results page take over.
  6. `docs: document intake prompt, LLM bounds, env vars and decisions` — PROMPTS.md, ARCHITECTURE.md bounds/data flow, TESTS.md, README decisions and .env.example.
- Audit hardening: strict Zod schemas reject extra LLM fields; input budget is estimated from UTF-8 bytes + 32 framing tokens and reconciliation records full reported usage; request body cap is enforced on streamed bytes (not only `content-length`); `x-vercel-forwarded-for` is preferred for per-IP buckets; client request has a 25s abort timeout; pricing source URL and check date are validated.
- Lint (0 errors, 4 unrelated tooling warnings), type-check, 131 tests across 15 files and the production build pass after audit hardening. `/api/intake` builds as a dynamic route.
**Learned:**
- Next.js 16 with Cache Components rejects route segment `runtime` config; the default runtime is already Node, so removing the export was the fix.
- Reserving before the call prevents concurrent overspend, and using UTF-8 byte length as a conservative token estimate plus recording full reported usage on reconciliation keeps real provider spend from being hidden. The trade-off is conservative accounting for failed calls and earlier pausing for plain-English input.
- Fail-closed guards make Redis a hard dependency for AI, but keep the manual form and results page fully usable — the right trade for a hard spend ceiling.
- Schema-valid LLM output is not the same as trustworthy output; deterministic post-processing is still required.
- A small REST client avoided a new dependency, but the Lua scripts now need a real-Upstash smoke test because the test fake re-implements them.
**Stuck on:**
- The intake model's official per-token prices are not filled in, so AI intake is off until they are verified by hand; the cap is only as accurate as those numbers.
- The Lua scripts have only run against the in-memory fake. Real Upstash, live provider JSON-mode compatibility and the Vercel function duration vs the 15s timeout are unverified.
- The review/confirm flow was exercised in SSR and with mocked responses, not against a live model in a browser.
- PROMPTS.md still needs the real prompt-iteration history.
**Tomorrow:**
- Day 5: Supabase lead capture, Resend email, share URL `/report/[id]` and the OG image.
- Run the real Upstash/LLM smoke tests and fill the prompt iteration history.

## Day 5 — 2026-12-22
<!-- Hours and personal reflection still need your own edit (not inferred). -->
**Hours worked:** 3
**Shipped today:**
- Made 6 commits:
  1. `refactor(http): share request helpers and add lead/report rate limits` — extracted the 16 KiB streamed body cap and client-IP resolution from the intake handler, and added `LIMITS.leadPerIpPerHour` (5) and `LIMITS.reportPerIpPerHour` (20).
  2. `feat(storage): add Supabase REST and Resend HTTP clients` — server-only fetch clients with 5 s timeouts, generic errors and injectable construction; strict network workload schema rejecting unknown models/extra keys/duplicate line ids; shared lead/email validation, site URL helper and Resend confirmation templates.
  3. `feat(api): add guarded POST /api/leads and /api/reports` — 16 KiB body cap, per-IP Redis limits that fail closed, strict Zod schemas, Supabase persistence that fails closed, server-side savings recomputation, best-effort confirmation email after a lead is saved, and UUID share paths.
  4. `feat(share): add public report page, 404 proxy check and dynamic OG images` — read-only `/report/[id]` server page recomputed with current list prices, `toPublicReport` whitelist, Proxy existence/syntax check for real 404s, custom not-found page, root OG image and savings-specific dynamic report OG image with generic fallback, metadata on the root layout and report page.
  5. `feat(results): wire share link, Meterline lead form and price-drop request form` — working ShareReportPanel (copy/open), real Meterline CTA submission and price-drop save form with honest success/error states; copy states that shares store workload lines only, numbers recalculate from current prices, and automated price-drop alerts are not live yet.
  6. `docs: add Supabase schema, env setup and Day 5 documentation` — `supabase/schema.sql` (tables, constraints, indexes, RLS enabled with no public policies, service-role grants), `.env.example`, README setup/decisions, ARCHITECTURE Day 5 flow/bounds/stack rationale, TESTS.md.
- Verification: lint (0 errors, 4 unrelated tooling warnings), type-check, 171 tests across 22 files and production build pass. Production-server smoke checks: root and report OG routes return 200 `image/png`; a seeded valid report renders computed savings without leaking extra contact fields from the row; malformed and missing report ids return HTTP 404 through Proxy; home/report metadata includes `og:image` and `twitter:image`; `/api/leads` and `/api/reports` return 503 when Redis/Supabase config is blank.
**Learned:**
- With Cache Components, Next.js sends a 200 shell before a request-time `notFound()` runs, even inside a fully awaited page. A real 404 for invalid or missing share links needs a Proxy check before the page streams; the page still keeps a `notFound()` fallback for the rare deletion race.
- A minimal injectable REST client plus fake `fetch` and in-memory stores kept Supabase/Resend tests network-free without adding dependencies, while `supabase/schema.sql` makes the RLS/privacy boundary reviewable.
- Copy has to match shipped capability: price-drop capture stores a request and sends one confirmation, but no automated monitoring job exists, so the UI and email explicitly say automated alerts are not live yet.
**Stuck on:**
- Real Supabase/Resend/Upstash round trips are still unverified by hand, including running `schema.sql` on a fresh project, RLS/grants behaviour, Resend sender/domain verification and deliverability, and the existing Upstash Lua scripts.
- Automated price-drop monitoring/alert dispatch and a token-based unsubscribe flow are not implemented; removal currently relies on replies to `EMAIL_FROM`.
- The Production smoke test used a local fake PostgREST server rather than the real Supabase project.
**Tomorrow:**
- Day 6: deploy to Vercel with real env vars, run live lead/share/email smoke tests, add screenshots and the deployed URL, and finish the retro and entrepreneurial docs.

## Day 6 — 2026-12-23
**Hours worked:** about 2.5 (estimated from commit times)
**Shipped today:**
- Engine fixes: batch savings use the uncached cost when caching is skipped, top-three options follow the same caching and batch rules, and the 20% committed discount applies to any positive remaining bill.
- Leads and sharing: optional role and monthly spend band, confirmation emails that always link to a `/report/<id>` page, and quality-tier badges on public reports.
- Pre-submission audit with Claude Code, which found and fixed: model choice based on list price before caching (it could recommend a switch that cost more than keeping the current model with caching), link previews pointing at `localhost` on the live site, and an intake request that let hidden reasoning tokens use up the output cap.
- Re-checked prices against the official pages and added Claude Opus 5.6 and Sonnet 5.6 (21 models).
- Wrote GTM, unit economics, metrics and landing copy; aligned the README, architecture and test docs.
**Learned:**
- Comparing models on list price is not enough: once caching is applied, the cheapest list price is often not the cheapest bill.
- A deployment can look healthy while its link previews and AI calls are broken, so the live URL needs its own check.
**Stuck on:**
- Live AI intake returns the manual fallback because the OpenAI account has no credits, so the prompt has not been tested against a real model yet.
**Tomorrow:**
- Submit, then watch the first real reports.

## Day 7 — 2026-12-24
**Hours worked:** about 3 (estimated from commit times and Claude Code session logs)
**Shipped today:**
- Moved the public site to https://frugai.shop and switched AI intake to Groq `gpt-oss-120b`; intake now works live.
- With Claude Code: an "Email me this report" form for every result with real savings (visitors saving $50-$999/month had no way to save by email), X and LinkedIn share links, a stronger call to action on shared reports, starting values for unknown token counts, `robots.txt` and `sitemap.xml`.
- Found the interface too text-heavy. Tried a stripped-down redesign with Claude Code, preferred the original card design, and went back to it with much shorter copy and the assumptions behind a click.
- Later the same day, replaced that card design with Claude Code: one describe-or-enter-numbers start screen, a waterfall chart of the bill instead of repeated stat cards, share/email/contact in dialogs, and a white, graphite and blue palette with Hanken Grotesk.
- Ran five descriptions through the live intake and recorded the results in PROMPTS.md.
- Had Claude Code test the live site end to end: every form, share link, example and phone layout passed, with Lighthouse mobile at 100 in all categories. Results are in TESTS.md.
**Learned:**
- Schema-valid output can still be wrong: "25 engineers, 60 PRs per working day" came back as 33,000 requests a month instead of 1,320. The prompt now covers it.
**Stuck on:**
- The new prompt fixes that input live (1,320 in two runs), but the same example is in the prompt, so I needed other wordings. A weekday and a weekly volume were each read correctly in one live run; "per customer" wording is untested.
**Tomorrow:**
- Nothing planned; submission is today.

## Assumptions
<!-- No questions allowed during the week: write each assumption you made here. -->
- Lever order is downgrade → routing → caching → batch → committed, and each step is costed on the post-previous-step workload so savings are marginal and sum to total. A lever saving less than $0.01/month is skipped.
- Routing sends 70% of a line to the cheapest eligible model up to one quality tier more permissive than its gate and keeps 30% on the current model. Routing is an alternative to a full downgrade, not stacked with it; whichever blended cost is lower wins, and the one-tier quality relaxation needs product confirmation.
- Cache writes are assumed to be 10% of cacheable tokens (90% reads) at ten or more requests per month. Below that, the write share rises to `1 / requests` so at least one cache write per request is billed and a single request cannot receive impossible cache hits. Models without published cache pricing get no caching savings.
- Plans (keep, downgrade, route) are compared on cost after caching and batch, and a replacement must also have a lower list cost than the current model so no lever shows a negative saving.
- "Use typical values" uses fixed input/output tokens per request: chat 2,000/500, classification 900/120, summarisation 6,000/500, code generation 4,000/1,000, RAG 5,000/500, agentic 10,000/1,000. These are judgment calls, not benchmarks. Unknown prefix and batch shares become 0%.
- Batch applies only to the batchable share where a provider publishes a batch rate: 50% for OpenAI, Anthropic, Google and Mistral; no batch rate is modelled for DeepSeek or Together AI.
- Committed-use discount is a flat 20% and applies to any positive bill left after the other levers, allocated proportionally across lines.
- Quality gates map as `frontier` → tier ≤ 1, `good_enough` → tier ≤ 2, `cheapest` → tier ≤ 4; tier bands follow Artificial Analysis Intelligence Index with documented task-specific overrides.
- Model prices and tier placements were checked on 2026-12-19, and prices again on 2026-12-23 (see `PRICING_SOURCES.md` and `MODEL_TIERS.md`).
- Meterline CTA is shown when modelled savings are at least $1,000/month. Under $50/month triggers an honest small-savings notice; under $1/month is reported as already efficient.
- Long-context surcharges, priority/regional uplifts, DeepSeek off-peak pricing, and cache storage fees are excluded because they are not uniformly published.
- The cost engine is pure deterministic arithmetic; no AI is used in estimates. Day 4 added plain-English LLM intake that only structures the description; the form and results page still work fully with AI off, paused or unconfigured.
- Workload drafts stay in browser localStorage only. Submitting a Meterline request or price-drop request sends the workload and contact fields to `/api/leads`, where they are stored in Supabase `leads`. Sharing a report sends only the workload lines to `/api/reports` and stores them in Supabase `reports`.
- Intake model prices are operator-supplied in env (`LLM_*_USD_PER_MTOK`) with an official source URL and check date. AI intake stays off until all four pricing env vars are set; the daily cap is only as accurate as those verified prices.
- The daily LLM cap is a code constant ($3), global across visitors, and resets at 00:00 UTC. It is not env-configurable, so it cannot be raised accidentally from a dashboard.
- Spend is reserved at worst case (UTF-8 byte length + 32 framing tokens for input, plus 800 output tokens) before the call and reconciled to reported usage afterwards. If reported usage exceeds the reservation, the full actual cost is recorded and the counter may exceed the cap (blocking further calls); failed calls keep their reservation.
- Intake fails closed: missing Redis, Redis errors, missing LLM config or unverified pricing all return the manual fallback and never call the LLM.
- Per-IP rate limiting prefers Vercel's `x-vercel-forwarded-for` (platform-set and preserved behind a proxy in front of Vercel), then falls back to the first `x-forwarded-for` entry and `x-real-ip`; malformed or missing IPs share an `unknown` rate-limit bucket. A fixed window can allow up to ~2× the hourly limit across a boundary; the daily cap is the hard guard. Outside Vercel, the deployment must supply a trusted proxy.
- Request bodies are capped at 16 KiB by declared `content-length` where present and by actual streamed bytes read (covering chunked, missing or lying headers). Oversized bodies return 413 manual fallback before parsing or rate limiting.
- LLM output is validated with strict Zod schemas (unexpected keys are rejected, not stripped); deterministic code then resolves model names (unknown → null), clamps numbers and shares, and filters `inferred`. The user reviews and confirms before any cost is calculated.
- Pricing env vars require an HTTPS `LLM_PRICING_SOURCE_URL` and a real `YYYY-MM-DD` check date; otherwise AI intake stays off.
- The user's description is sent only to the configured LLM provider and is not logged or stored. Confirmed workload lines persist in localStorage like manual entries.
- The 15s LLM timeout plus 2s Redis timeout assume the deployment allows a function duration of at least ~17s; this still needs checking on the Vercel plan.
- Intake tests use a fake Redis and fake fetch; the Lua scripts and live provider behaviour are verified by hand, not in CI.
- Supabase/Resend schema and clients are implemented over REST per `supabase/schema.sql`, which an operator must run once in a new Supabase project. RLS is enabled on `reports` and `leads` with no policies; `anon` and `authenticated` are revoked, while the server-side service role gets only the needed select/insert grants. The service role key must never be exposed to the browser.
- Shared reports are addressed by unguessable UUID v4 links but are not access-controlled: anyone with the link can read the stored workload. There is no expiry, deletion, moderation or takedown flow yet. `reports` stores only `id`, `workload` and `created_at` (no contact fields); `toPublicReport` whitelists those fields and drops extra columns. A lead may reference a `report_id`, but a report never references a lead.
- Public share pages recompute the deterministic engine with the current model price list and tiers instead of storing frozen numbers, so a shared estimate can change when prices or tiers are updated. The copy states that numbers are recalculated from current list prices. Because Cache Components streams a 200 shell, `src/proxy.ts` checks the UUID format and stored row before streaming so malformed or missing links return a real 404; this adds one Supabase read per share page on top of the page/metadata read.
- Lead savings are recomputed on the server from the strict workload using `buildWorkloadReport`; client-submitted savings fields are rejected as unexpected keys. Lead kinds are `meterline` and `price_drop`. Request bodies are capped at 16 KiB (413), validation failures return 400, and per-IP fixed-window limits are 5/hour for leads and 20/hour for reports (429), failing closed with 503 when Redis or Supabase is missing or errors. The earlier caveats about `x-vercel-forwarded-for`, proxy trust and fixed-window bursts also apply to these endpoints.
- Postgres writes report failures as generic 503s; Supabase/Resend calls time out at 5 s and never log or return provider bodies or keys. A lead is persisted before any email is sent, so a Resend failure (or missing Resend config) still returns 201 with `emailSent: false`; the UI tells the visitor whether the confirmation email was sent rather than asking them to resubmit and create a duplicate.
- Price-drop capture currently stores the email and workload and sends one confirmation email; no scheduled price-monitoring job or automated alert dispatch exists, and the UI/email say so. Removal currently relies on the recipient replying to `EMAIL_FROM`, so the configured sender must accept replies; there is no automated unsubscribe token/link yet. Meterline follow-up is manual from the stored leads; there is no notification to the operator beyond checking Supabase.
- Supabase, Resend and report/proxy tests use fake stores, fake fetch and a fake Redis. The real schema/RLS, live Supabase/Resend calls, email deliverability, and deployed Vercel proxy/runtime behaviour are VERIFY BY HAND, not covered in CI.
