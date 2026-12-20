# Tests

Run all: `npm test` (Vitest). CI runs lint, type-check and tests on every push to `main`.

| File | Covers |
|---|---|
| `tests/engine/cost.test.ts` | Per-million token pricing; monthly input+output cost; zero-request edge case |
| `tests/engine/optimize.test.ts` | Downgrade respects quality tier; caching uses provider cache read/write prices; low-volume cache writes skipped instead of shown as savings; batch applies to batchable share only; lever order and marginal savings sum to total with no double-counting; committed discount threshold; efficient setups report ~$0; tier data integrity |
| `tests/intake/validate.test.ts` | Valid LLM JSON accepted (also inside code fences); non-JSON rejected; schema violations rejected |
| `tests/workload/form.test.ts` | Drafts validated with the shared Zod schemas: default and all examples valid; percent inputs convert to 0..1 shares; inline errors for blank, non-integer, out-of-range and over-long inputs; unknown/wrong-provider models and bad enums rejected; 1–10 line limit and duplicate ids; first-invalid-field helper for focus |
| `tests/workload/storage.test.ts` | Versioned localStorage envelope round-trip; corrupted, missing, outdated, stale-model, provider-mismatch and duplicate-id data fall back to null; in-progress drafts with blank fields still restore; SSR guard returns null and blocked reads/writes fail quietly |
| `tests/workload/report.test.ts` | Hand-checked default report ($900 -> $177.27, lever sum equals total); deterministic routing/downgrade/keep reasons and recommended changes; top-3 model options with price, tier and trade-off text; lever chart text alternative; honesty bands at $1/$50/$1,000; assumption lines include 20% committed, 70/30 routing, cache write share, check date and exclusions; USD/date/tier formatting |

**Current suite:** 6 files, 53 tests (22 engine + 3 intake validation + 28 Day 3 workload form/storage/report). `npm run build` is still run manually; CI runs lint, type-check and tests.

<!-- Minimum 8 tests: at least 5 on the cost engine (one MUST prove levers aren't double-counted) and at least 2 on LLM-output validation. Add each new test file here. -->
