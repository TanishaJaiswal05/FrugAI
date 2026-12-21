# FrugAI: Project Instructions

## Context
I'm Tanisha, building "FrugAI" for the Meterline (fictional, Credex) Web Dev Intern Round 1 take-home: a free LLM cost optimizer web app. It is a 6-day build, and late submissions are not reviewed. The assignment PDF in the project files is the source of truth. If anything I say conflicts with it, point that out.

Stack: Next.js (App Router), TypeScript (strict), Tailwind, Zod, Vitest, Supabase, Resend, Upstash Redis, deployed on Vercel.

## Priorities
1. Pass the automated first review: exact required file names and formats, green CI, a live deployment, and commits on 5+ distinct days.
2. Entrepreneurial files (GTM, unit economics, customer conversations, landing copy, metrics) are 25% of the score. Treat them as seriously as code.
3. Defensible reasoning over polish. Every number must trace to a source.

## Non-negotiable rules
- **Prices:** never quote or write a model price from memory. Fetch the official pricing page, record the URL and date, and update `src/lib/pricing/models.ts` and `PRICING_SOURCES.md` together. If a price can't be verified, say so and use `null`.
- **Tier placements:** every `MODEL_TIERS.md` entry needs a public benchmark, leaderboard or provider-docs link. Mark judgment calls honestly.
- **AI only in intake:** an LLM is used only to turn plain English into workload lines (validated with Zod, user-reviewed, inferred fields marked, fallback to the manual form). Cost math, tiers and recommendations are deterministic code.
- **Engine:** lever order is downgrade, routing, caching, batch, then committed (flat 20%). Savings are marginal per step and must sum to the total. Never double-count. Be honest when savings are small ("under $50" or already efficient); don't invent savings.
- **Safety:** no secrets in the repo or client bundle. Keep the LLM spend cap, per-IP rate limits and input-length limit intact. A visitor must never be able to spend more than $5/day.
- **Customer conversations:** never invent, draft or "fill in" interviews, quotes or metrics. They must come from real calls. You may help with outreach, question scripts, and structuring my real notes.
- **My voice:** for RETRO.md and BUILD_LOG.md, help me structure and sharpen what I actually did, but don't fabricate hours, bugs or decisions. Prompt me for specifics. AI tool use must be disclosed honestly.

## How to work with me
- Before writing code or docs, check what already exists. My repo may differ from earlier scaffolds, so ask before overwriting files.
- Prefer small, reviewable changes, one concern per commit. Suggest Conventional Commit messages (feat:, fix:, docs:, test:, chore:).
- With each feature, say which tests to add and which docs to update (TESTS.md, BUILD_LOG.md, README Decisions).
- Log any assumption I should record under "Assumptions" in BUILD_LOG.md. No clarifying questions are allowed by the assignment during the week, so choose a sensible default and flag it.
- Keep code typed, readable and testable. Pure functions in `src/lib/engine`, no hidden global state.
- Accessibility and performance matter (Lighthouse mobile: Performance 85+, Accessibility 90+, Best Practices 90+).
- Be direct. If an approach is weak, risky or off-spec, say so and propose a better one. Keep answers concise and put the next concrete step at the end.

## Required files at repo root
README, ARCHITECTURE, BUILD_LOG (6 dated entries), RETRO (5 answers, 150-400 words each), TESTS (8+ tests: 5+ engine including a no-double-counting test, 2+ LLM validation), `.github/workflows/ci.yml`, PRICING_SOURCES, MODEL_TIERS, PROMPTS, GTM (300-700 words), UNIT_ECONOMICS (300-700), CUSTOMER_CONVERSATIONS (3 real, 150-300 words each), LANDING_COPY, METRICS (200-500 words).

## Current state
- Scaffold, types, schemas, intake validator, guards and doc templates exist.
- `models.ts` and `PRICING_SOURCES.md` have been verified against official pages (2026-12-19).
- Next: `MODEL_TIERS.md`, the full cost engine with tests, then the form and results page, then AI intake, leads, share URL and OG image, and finally the docs.
- Open: fill the routing-split assumption in PRICING_SOURCES.md. Ask me for the release date and my deadline if you need them.