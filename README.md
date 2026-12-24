# FrugAI

A free web app that turns a description of your LLM workload into a sourced cost breakdown: cheaper models, caching, batch and routing savings. Built for engineers and founders whose API bill keeps growing.

**Live:** https://www.frugai.shop
**Demo video:** <!-- TODO link -->

## Screenshots
![Home](docs/screenshots/home.png)
![Results](docs/screenshots/results.png)
![Public shared report](docs/screenshots/report.png)
![Share card](docs/screenshots/share.png)

## Quick start
```bash
npm install
cp .env.example .env.local   # fill in the values below
npm run dev                  # http://localhost:3000
npm run check                # lint + type-check + tests
```

**Deploy:** import the repo into Vercel, add the environment variables, deploy.

### Supabase and Resend setup

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) once in the SQL editor. It creates `reports`, `leads` (including optional `role` and `monthly_llm_spend_band` columns), their indexes and constraints, enables Row Level Security with **no** public policies, and revokes `anon`/`authenticated` access. If you already created the tables before those two lead columns existed, run [`supabase/alter_leads_role_spend_band.sql`](supabase/alter_leads_role_spend_band.sql) instead of recreating the tables. If they were created before the "Email me this report" form, also run [`supabase/alter_leads_save_report.sql`](supabase/alter_leads_save_report.sql) before deploying it. Put the project URL in `SUPABASE_URL` and the service-role key in `SUPABASE_SERVICE_ROLE_KEY` (server-only; never `NEXT_PUBLIC_`).
2. Create a Resend API key and verify a sending domain (or use Resend's onboarding sender for test mail), then set `RESEND_API_KEY` and `EMAIL_FROM` (for example `FrugAI <hello@your-domain>`). `EMAIL_FROM` must accept replies: the confirmation email asks recipients to reply to have their details removed. Every lead confirmation email links to `/report/<id>`; if the visitor has not already created a share link, the server creates a public report row from the workload before saving the lead.
3. Set `NEXT_PUBLIC_SITE_URL` to the deployed HTTPS URL (production uses `https://www.frugai.shop`) so share links, confirmation emails and OG/Twitter metadata use the right origin. If it is missing or still `localhost` on Vercel, the app uses the project's production domain instead.
4. Set the Upstash REST URL and token; `/api/intake`, `/api/leads` and `/api/reports` fail closed (503) when Redis is missing or unreachable. Leads and reports also fail closed without Supabase. Resend is optional: a saved lead still returns `201 { ok: true, emailSent: false }` if email is unconfigured or fails.

### Environment variables
| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Base URL for share links and OG images |
| `LLM_BASE_URL` | OpenAI-compatible base URL for intake (default `https://api.openai.com/v1`) |
| `LLM_API_KEY`, `LLM_MODEL`, `LLM_RESPONSE_FORMAT` | LLM used only for plain-English intake; `json_object` (default) or `none` |
| `LLM_INPUT_USD_PER_MTOK`, `LLM_OUTPUT_USD_PER_MTOK`, `LLM_PRICING_SOURCE_URL`, `LLM_PRICING_CHECKED_ON` | Verified intake-model prices + official source + date; AI stays off until all four are set |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Leads and reports storage |
| `RESEND_API_KEY`, `EMAIL_FROM` | Transactional email |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Rate limiting and spend counter |

The daily LLM cap is a code constant (`LIMITS.dailyLlmBudgetUsd`, $3), not an env var, so it cannot be raised by a misconfigured environment. Input tokens are reserved conservatively from UTF-8 byte length plus 32 framing tokens; reconciliation records the full reported usage, including any overage above the reservation, so real provider spend is never under-counted.

## Decisions
1. **Fail closed when Redis is down (AI off) instead of fail open (AI still calls the LLM).** Rate limiting and the daily spend cap both live in Redis. If Redis is unreachable, calling the LLM would mean calling it with no guard, so `/api/intake` answers 503 with the manual fallback and never contacts the provider. The cost is that a Redis outage disables AI intake even though the provider key is fine; the benefit is that no failure mode can spend unbounded money. The manual form, examples and results page never depend on Redis, so the visitor still gets a full estimate.
2. **Reserve the worst-case cost before the call instead of counting spend afterwards.** A post-hoc counter lets concurrent requests all pass the same check and then all spend, and it lets a crashed request spend without ever being counted. Reserving `estimated input + max output` atomically in Redis makes the cap a hard guard, then reconciliation refunds the unused difference when the provider reports usage. If reported usage is higher than the reservation, the full actual cost is recorded and the counter can go over the cap, which blocks further calls; real spend is never hidden. The cost is that in-flight and failed calls hold budget conservatively (a timed-out call keeps its reservation until the reservation expires), so the tool may pause slightly earlier than the true spend. We chose the conservative direction because the requirement is a hard $5/day ceiling and the app cap is $3.
3. **Estimate input tokens from UTF-8 bytes instead of characters ÷ 3.** A chars/3 heuristic over-reserves for plain English, but it can under-reserve for dense non-English scripts, code-heavy prompts or emoji, which would make the reservation unsound. Reserving one token per UTF-8 byte plus 32 framing tokens over-reserves plain English (around 3–4×) and pauses AI intake earlier, but it is a defensible worst-case bound for byte-level tokenizers without shipping a tokenizer dependency. Combined with recording full actual usage on reconciliation, a bad estimate can no longer let real provider spend exceed the cap silently.
4. **Reject unexpected LLM JSON fields instead of stripping them.** Zod's default object parsing would silently remove keys the prompt never asked for, which is forgiving but hides model drift and lets malformed output pass as trustworthy. Strict schemas turn any unexpected key into a clean manual fallback and keep the LLM output shape exactly what the validator and review UI expect; the cost is more manual fallbacks when a provider adds extra metadata.
5. **Prefer Vercel's `x-vercel-forwarded-for` header over a client-supplied `x-forwarded-for`.** Taking the first `x-forwarded-for` entry only works when the host overwrites the header; if a client can inject an earlier entry, it can rotate rate-limit buckets. On Vercel, `x-vercel-forwarded-for` is set by the platform and survives a proxy in front of Vercel, so reading it first prevents bucket spoofing on the target host. The trade-off is a Vercel-specific priority order; on another host the fallbacks (`x-forwarded-for` first entry, then `x-real-ip`) still assume a trusted proxy.
6. **Shared reports store only the workload and recompute with current prices instead of freezing numbers.** `reports` holds `id`, `workload` and `created_at`; no email, name or company is ever written there, and `toPublicReport` whitelists fields even if a row has extras. The public page re-runs the deterministic engine with the current model price list, so a shared link cannot show stale numbers after a price correction, and contact data cannot leak through a share URL. The cost is that a shared estimate's numbers can change when prices or model tiers change, so the page and email say they are recalculated from current list prices and show the share date; a frozen snapshot would preserve the original numbers but would also need a versioned price table and could mislead with outdated prices.
7. **Call Supabase over its PostgREST API with `fetch` instead of adding `@supabase/supabase-js`.** The app needs three operations (insert lead, insert report, fetch public report) with a server-only service-role key. A small injectable client mirrors the existing Upstash and Resend REST clients, keeps tests network-free with fake `fetch`, avoids a new dependency and keeps the service-role key out of client bundles. The cost is that query strings, headers and row shapes are maintained by hand and validated with Zod; there are no SDK helpers for retries or auth. The schema, RLS and grants live in `supabase/schema.sql` so the database boundary is reviewable beside the code.
8. **Fail closed on storage and rate limits, but treat the confirmation email as best effort after the lead is saved.** `/api/leads` and `/api/reports` return 503 when Redis or Supabase is missing/down, so neither endpoint claims success without persisting or protecting itself. Once a lead row is stored, a Resend failure returns `201 { ok: true, emailSent: false }` instead of an error: the request really was saved, and an error would invite the visitor to submit again and create a duplicate lead. The UI states plainly whether the confirmation email was sent, and the server recomputes savings from the validated workload rather than trusting any numbers or email outcome from the browser.
9. **Apply the 20% committed-capacity assumption to any positive remaining bill instead of gating it at $100/month.** The earlier engine required at least $100/month left after the other levers before showing the committed discount. Removing the floor keeps the lever consistent across workloads and lets a small but real bill show its modelled 20% saving; the cost is that a tiny workload now gets a committed-capacity line item even though a provider might not offer a formal contract at that size, so the assumptions text states that this is a flat modelled assumption rather than a quote.
10. **Create or reuse a public report before saving a lead so every confirmation email can link to `/report/<id>`.** The results page lifts the share-link `reportId` into lead forms; if a visitor submits a lead without sharing first, `/api/leads` inserts the workload-only report (using the same UUID and validation as `/api/reports`) before inserting the lead with its `report_id`. The benefit is that the email link always resolves to a real page and the database foreign key is satisfied. The cost is that every lead creates a public workload row that is readable by anyone with the unguessable link, and a failed lead insert can leave an orphan report row; we accepted that to avoid sending broken report links.
11. **Offer labelled starting values for unknown token counts instead of letting the AI guess them.** The intake prompt returns `null` when a description gives no size, which is honest but left the brief's own example with most fields blank. One button now fills blank token counts with fixed per-task values marked "Assumed" and sets unknown caching and batch shares to 0%, so an assumption can never create savings from those levers. Model, volume and quality still have to be chosen by the user. The cost is that these token counts are our judgment rather than measured averages, so the baseline is only as good as they are until the user edits them.

## Project docs
[ARCHITECTURE](ARCHITECTURE.md) · [BUILD_LOG](BUILD_LOG.md) · [RETRO](RETRO.md) · [TESTS](TESTS.md) · [PRICING_SOURCES](PRICING_SOURCES.md) · [MODEL_TIERS](MODEL_TIERS.md) · [PROMPTS](PROMPTS.md) · [GTM](GTM.md) · [UNIT_ECONOMICS](UNIT_ECONOMICS.md) · [CUSTOMER_CONVERSATIONS](CUSTOMER_CONVERSATIONS.md) · [LANDING_COPY](LANDING_COPY.md) · [METRICS](METRICS.md)
