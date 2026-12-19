# Tests

Run all: `npm test` (Vitest). CI runs lint, type-check and tests on every push to `main`.

| File | Covers |
|---|---|
| `tests/engine/cost.test.ts` | Per-million token pricing; monthly input+output cost; zero-request edge case |
| `tests/engine/optimize.test.ts` | Downgrade respects quality tier; caching uses provider cache read/write prices; batch applies to batchable share only; lever order and marginal savings sum to total with no double-counting; committed discount threshold; efficient setups report ~$0; tier data integrity |
| `tests/intake/validate.test.ts` | Valid LLM JSON accepted (also inside code fences); non-JSON rejected; schema violations rejected |

<!-- Minimum 8 tests: at least 5 on the cost engine (one MUST prove levers aren't double-counted) and at least 2 on LLM-output validation. Add each new test file here. -->
