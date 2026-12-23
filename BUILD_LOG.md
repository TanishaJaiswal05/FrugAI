# Build Log

<!-- One entry per day, all 6 days. Day off? Write it anyway with Hours worked: 0 and a one-line reason.
     Write each entry the same evening. Keep this exact format.
     Shipped-today facts are listed from git log; hours and reflections are left for Tanisha to fill in. -->

## Day 1 — 2026-12-18
**Hours worked:** [TANISHA: fill in hours]
**Shipped today:**
- No commits in git log for this date.
- [TANISHA: summarize the Day 1 planning/exploration work you did.]
**Learned:**
- [TANISHA: fill in what you learned.]
**Stuck on:**
- [TANISHA: fill in what you were stuck on.]
**Tomorrow:**
- [TANISHA: fill in what you planned for Day 2.]

## Day 2 — 2026-12-19
**Hours worked:** [TANISHA: fill in hours]
**Shipped today:**
- Made 4 commits:
  1. `2f3a9f9` `chore: scaffold Next.js app with types, schemas and CI`
  2. `63e8080` `feat: add model pricing data with sources`
  3. `efa09c6` `feat(engine): add deterministic cost optimizer and model tiers`
  4. `aef358c` `docs: add day 2 build log`
**Learned:**
- [TANISHA: fill in what you learned.]
**Stuck on:**
- [TANISHA: fill in what you were stuck on.]
**Tomorrow:**
- [TANISHA: fill in what you planned for Day 3.]

## Day 3 — 2026-12-20
**Hours worked:** [TANISHA: fill in hours]
**Shipped today:**
- Made 6 commits:
  1. `0d1cb07` `docs: fix day 2 commit list`
  2. `69ed57e` `feat(workload): add Day 3 estimator flow and harden cost engine`
  3. `e85e86f` `docs: add Day 3 build log entry and assumptions`
  4. `158cf0b` `fix(mobile): stack home preview pricing on narrow screens`
  5. `0b93e9c` `fix(nav): hide How it works link correctly below sm`
  6. `590ada4` `refactor(validation): derive workload draft rules from shared schemas`
**Learned:**
- [TANISHA: fill in what you learned.]
**Stuck on:**
- [TANISHA: fill in what you were stuck on.]
**Tomorrow:**
- [TANISHA: fill in what you planned for Day 4.]

## Day 4 — 2026-12-21
**Hours worked:** [TANISHA: fill in hours]
**Shipped today:**
- Made 9 commits:
  1. `51bd060` `feat(guards): add Upstash REST client, rate limiter and atomic spend cap`
  2. `26afd6b` `feat(intake): add injectable OpenAI-compatible LLM client and pricing config`
  3. `65ba3d3` `feat(intake): add guarded extraction prompt and deterministic post-processing`
  4. `78cd73a` `feat(api): implement guarded POST /api/intake with manual fallback`
  5. `f8210a9` `feat(intake): add review-and-confirm UI for extracted workloads`
  6. `a78f7c2` `docs: document intake prompt, LLM bounds, env vars and decisions`
  7. `bd73142` `docs(build-log): add Day 4 entry and intake assumptions`
  8. `3b819bc` `docs(prompts): record initial prompt version and live-iteration status`
  9. `a4a9ba4` `updated BUILD_LOG.md`
**Learned:**
- [TANISHA: fill in what you learned.]
**Stuck on:**
- [TANISHA: fill in what you were stuck on.]
**Tomorrow:**
- [TANISHA: fill in what you planned for Day 5.]

## Day 5 — 2026-12-22
**Hours worked:** 3
**Shipped today:**
- Made 7 commits:
  1. `99edd15` `fix(intake): harden Day 4 guards, validation and review flow`
  2. `e79b27c` `refactor(http): share request helpers and add lead/report rate limits`
  3. `1f15b6f` `feat(storage): add Supabase REST and Resend HTTP clients`
  4. `c2989a0` `feat(api): add guarded POST /api/leads and /api/reports`
  5. `89f8c8a` `feat(share): add public report page, 404 proxy check and dynamic OG images`
  6. `85e293f` `feat(results): wire share link, Meterline lead form and price-drop request form`
  7. `7b5d0ba` `docs: add Supabase schema, env setup and Day 5 documentation`
**Learned:**
- [TANISHA: fill in what you learned.]
**Stuck on:**
- [TANISHA: fill in what you were stuck on.]
**Tomorrow:**
- [TANISHA: fill in what you planned for Day 6.]

## Day 6 — 2026-12-23
**Hours worked:** [TANISHA: fill in hours]
**Shipped today:**
- Made 11 commits before this build-log entry:
  1. `b7f1576` `fix(engine): apply committed discount to any positive remaining bill`
  2. `3c16d04` `fix(engine): compute batch savings from uncached cost when caching is skipped`
  3. `4c28f03` `fix(engine): apply caching and batch rules to top model options`
  4. `3d0138b` `test(engine): assert all five lever savings sum to total`
  5. `9a627d1` `feat(leads): capture optional role and monthly LLM spend band`
  6. `4ae7cf2` `fix(leads): link confirmation emails to a /report/<id> page`
  7. `7a47c96` `fix(intake): allow 30s maxDuration for clean timeout fallback`
  8. `26ff421` `feat(report): show quality-tier badges on public top model options`
  9. `e439edd` `docs(marketing): write GTM, unit economics, metrics and landing copy`
  10. `17ba2b7` `docs(pricing): format sources as Markdown and note DeepSeek mid-tier gap`
  11. `c66d912` `docs: align README, architecture and test docs with Day 6 behavior`
- Verification on Day 6: lint (0 errors, 4 pre-existing tooling warnings), type-check, 177 tests across 24 files, and production build pass.
**Learned:**
- [TANISHA: fill in what you learned.]
**Stuck on:**
- [TANISHA: fill in what you were stuck on.]
**Tomorrow:**
- [TANISHA: fill in next steps after submission.]

## Assumptions
<!-- No questions allowed during the week: write each assumption you made here. -->
- Lever order is downgrade → routing → caching → batch → committed, and each step is costed on the post-previous-step workload so savings are marginal and sum to total. A lever saving less than $0.01/month is skipped. The top-three model options are costed with the same caching, batch, minimum-saving and lever-skip rules as the main engine.
- Routing sends 70% of a line to the cheapest eligible model up to one quality tier more permissive than its gate and keeps 30% on the current model. Routing is an alternative to a full downgrade, not stacked with it; whichever blended cost is lower wins, and the one-tier quality relaxation needs product confirmation.
- Cache writes are assumed to be 10% of cacheable tokens (90% reads) at ten or more requests per month. Below that, the write share rises to `1 / requests` so at least one cache write per request is billed and a single request cannot receive impossible cache hits. Models without published cache pricing get no caching savings.
- Batch applies only to the batchable share where a provider publishes a batch rate: 50% for OpenAI, Anthropic, Google and Mistral; no batch rate is modelled for DeepSeek or Together AI. When caching is skipped or yields no saving, batch savings are computed from the uncached cost for that batchable share so the lever math stays coherent and additive.
- Committed-use discount is a flat 20% and applies whenever the bill remaining after the other levers is positive, allocated proportionally across lines; a zero bill receives no discount. This is a modelled assumption, not a contract quote, and the assumptions text says so.
- Quality gates map as `frontier` → tier ≤ 1, `good_enough` → tier ≤ 2, `cheapest` → tier ≤ 4; tier bands follow Artificial Analysis Intelligence Index with documented task-specific overrides.
- Model prices and tier placements were checked on 2026-12-19 (see `PRICING_SOURCES.md` and `MODEL_TIERS.md`). DeepSeek has no mid-tier model in the catalogue (only V4 Pro and V4.1 Flash), which is noted in both docs.
- Meterline CTA is shown when modelled savings are at least $1,000/month. Under $50/month triggers an honest small-savings notice; under $1/month is reported as already efficient.
- Long-context surcharges, priority/regional uplifts, DeepSeek off-peak pricing, and cache storage fees are excluded because they are not uniformly published.
- The cost engine is pure deterministic arithmetic; no AI is used in estimates. Plain-English LLM intake only structures the description; the form and results page work fully with AI off, paused or unconfigured.
- Workload drafts stay in browser localStorage only. Submitting a Meterline request or price-drop request sends the workload and contact fields to `/api/leads`, where they are stored in Supabase `leads`. The Meterline lead form includes optional role (max 100 characters) and monthly LLM spend band (`under_100`, `100_999`, `1000_9999`, `10000_plus`, `not_sure`); `supabase/schema.sql` includes both columns, and an existing database needs `supabase/alter_leads_role_spend_band.sql` run once. Sharing a report sends only the workload lines to `/api/reports` and stores them in Supabase `reports`.
- Submitting a lead creates or reuses a public report row before the lead is saved, so the confirmation email always links to `/report/<id>`. The returned `reportId` is lifted into the results page lead forms; without one, the server generates and validates a UUID v4 and inserts the workload-only report first. A failed lead insert can leave an orphan report row, and the lead's public link is readable by anyone who has the unguessable UUID.
- Intake model prices are operator-supplied in env (`LLM_*_USD_PER_MTOK`) with an official source URL and check date. AI intake stays off until all four pricing env vars are set; the daily cap is only as accurate as those verified prices.
- The daily LLM cap is a code constant ($3), global across visitors, and resets at 00:00 UTC. It is not env-configurable, so it cannot be raised accidentally from a dashboard.
- Spend is reserved at worst case (UTF-8 byte length + 32 framing tokens for input, plus 800 output tokens) before the call and reconciled to reported usage afterwards. If reported usage exceeds the reservation, the full actual cost is recorded and the counter may exceed the cap (blocking further calls); failed calls keep their reservation.
- Intake fails closed: missing Redis, Redis errors, missing LLM config or unverified pricing all return the manual fallback and never call the LLM.
- Per-IP rate limiting prefers Vercel's `x-vercel-forwarded-for` (platform-set and preserved behind a proxy in front of Vercel), then falls back to the first `x-forwarded-for` entry and `x-real-ip`; malformed or missing IPs share an `unknown` rate-limit bucket. A fixed window can allow up to ~2× the hourly limit across a boundary; the daily cap is the hard guard. Outside Vercel, the deployment must supply a trusted proxy.
- Request bodies are capped at 16 KiB by declared `content-length` where present and by actual streamed bytes read (covering chunked, missing or lying headers). Oversized bodies return 413 manual fallback before parsing or rate limiting.
- LLM output is validated with strict Zod schemas (unexpected keys are rejected, not stripped); deterministic code then resolves model names (unknown → null), clamps numbers and shares, and filters `inferred`. The user reviews and confirms before any cost is calculated.
- Pricing env vars require an HTTPS `LLM_PRICING_SOURCE_URL` and a real `YYYY-MM-DD` check date; otherwise AI intake stays off.
- The user's description is sent only to the configured LLM provider and is not logged or stored. Confirmed workload lines persist in localStorage like manual entries.
- `/api/intake` exports `maxDuration = 30`, giving headroom beyond the 15s LLM timeout plus 2s Redis timeout so a timed-out call can return its 504 manual fallback before the platform kills the function. The deployed Vercel plan's actual duration limit still needs to be checked by hand.
- Intake tests use a fake Redis and fake fetch; the Lua scripts and live provider behaviour are verified by hand, not in CI.
- Supabase/Resend schema and clients are implemented over REST per `supabase/schema.sql`, which an operator must run once in a new Supabase project. RLS is enabled on `reports` and `leads` with no policies; `anon` and `authenticated` are revoked, while the server-side service role gets only the needed select/insert grants. The service role key must never be exposed to the browser.
- Shared reports are addressed by unguessable UUID v4 links but are not access-controlled: anyone with the link can read the stored workload. There is no expiry, deletion, moderation or takedown flow yet. `reports` stores only `id`, `workload` and `created_at` (no contact fields); `toPublicReport` whitelists those fields and drops extra columns. A lead may reference a `report_id`, but a report never references a lead.
- Public share pages recompute the deterministic engine with the current model price list and tiers instead of storing frozen numbers, so a shared estimate can change when prices or tiers are updated. The copy states that numbers are recalculated from current list prices. Because Cache Components streams a 200 shell, `src/proxy.ts` checks the UUID format and stored row before streaming so malformed or missing links return a real 404; this adds one Supabase read per share page on top of the page/metadata read.
- Public report top-three option cards show quality-tier badges and meets/below-bar labels matching the private results page.
- Lead savings are recomputed on the server from the strict workload using `buildWorkloadReport`; client-submitted savings fields are rejected as unexpected keys. Lead kinds are `meterline` and `price_drop`. Request bodies are capped at 16 KiB (413), validation failures return 400, and per-IP fixed-window limits are 5/hour for leads and 20/hour for reports (429), failing closed with 503 when Redis or Supabase is missing or errors. The earlier caveats about `x-vercel-forwarded-for`, proxy trust and fixed-window bursts also apply to these endpoints.
- Postgres writes report failures as generic 503s; Supabase/Resend calls time out at 5 s and never log or return provider bodies or keys. A lead is persisted before any email is sent, so a Resend failure (or missing Resend config) still returns 201 with `emailSent: false`; the UI tells the visitor whether the confirmation email was sent rather than asking them to resubmit and create a duplicate.
- Price-drop capture currently stores the email and workload and sends one confirmation email; no scheduled price-monitoring job or automated alert dispatch exists, and the UI/email say so. Removal currently relies on the recipient replying to `EMAIL_FROM`, so the configured sender must accept replies; there is no automated unsubscribe token/link yet. Meterline follow-up is manual from the stored leads; there is no notification to the operator beyond checking Supabase.
- Supabase, Resend and report/proxy tests use fake stores, fake fetch and a fake Redis. The real schema/RLS, `supabase/alter_leads_role_spend_band.sql`, live Supabase/Resend calls, email deliverability, and deployed Vercel proxy/runtime behaviour are VERIFY BY HAND, not covered in CI.
