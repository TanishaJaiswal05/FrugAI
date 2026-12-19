# Tests

Run all: `npm test` (Vitest). CI runs lint, type-check and tests on every push to `main`.

| File | Covers |
|---|---|
| `tests/engine/cost.test.ts` | Per-million token pricing; monthly input+output cost; zero-request edge case |
| `tests/intake/validate.test.ts` | Valid LLM JSON accepted (also inside code fences); non-JSON rejected; schema violations rejected |

<!-- Minimum 8 tests: at least 5 on the cost engine (one MUST prove levers aren't double-counted) and at least 2 on LLM-output validation. Add each new test file here. -->

## Still to write
<!-- Delete this section when done. -->
- Engine: downgrade respects quality tier
- Engine: caching math uses provider cache read/write prices
- Engine: batch math on the batchable share only
- Engine: **levers are not double-counted (per-lever savings sum to total; no caching savings on a replaced model)**
- Engine: already-efficient setup reports ~$0 savings
