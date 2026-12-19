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

## Day 3 — YYYY-MM-DD
**Hours worked:** X
**Shipped today:** ...
**Learned:** ...
**Stuck on:** ...
**Tomorrow:** ...

## Day 4 — YYYY-MM-DD
**Hours worked:** X
**Shipped today:** ...
**Learned:** ...
**Stuck on:** ...
**Tomorrow:** ...

## Day 5 — YYYY-MM-DD
**Hours worked:** X
**Shipped today:** ...
**Learned:** ...
**Stuck on:** ...
**Tomorrow:** ...

## Day 6 — YYYY-MM-DD
**Hours worked:** X
**Shipped today:** ...
**Learned:** ...
**Stuck on:** ...
**Tomorrow:** ...

## Assumptions
<!-- No questions allowed during the week: write each assumption you made here. -->
- Lever order is downgrade → routing → caching → batch → committed, and each step is costed on the post-previous-step workload so savings are marginal and sum to total.
- Routing sends 70% of a line to the cheapest model one tier more permissive than its quality gate and keeps 30% on the current model; the cheaper blended cost wins.
- Cache writes are assumed to be 10% of cacheable tokens (90% reads); providers without cache pricing fall back to standard input pricing.
- Committed-use discount is a flat 20% and applies only when post-lever monthly spend is at least $100, allocated proportionally across lines.
- Quality gates map as `frontier` → tier ≤ 1, `good_enough` → tier ≤ 2, `cheapest` → tier ≤ 4; tier bands follow Artificial Analysis Intelligence Index with documented task-specific overrides.
- Model prices and tier placements were checked on 2026-12-19 (see `PRICING_SOURCES.md` and `MODEL_TIERS.md`).
- Meterline CTA is shown when modelled savings are at least $1,000/month.
- Long-context surcharges, priority/regional uplifts, DeepSeek off-peak pricing, and cache storage fees are excluded because they are not uniformly published.
