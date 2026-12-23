# Model Tiers

Tier 1 = frontier, 2 = strong, 3 = capable, 4 = basic. Every placement below has a public source and was checked on **2026-12-19**, except Claude Opus 5.6 and Sonnet 5.6, which were added on **2026-12-23**. Judgment calls are marked.

## How to read this table

- One row per model. Columns are the six task types the workload form supports.
- **Judgment? = No** means the tier follows from the public [Artificial Analysis Intelligence Index](https://artificialanalysis.ai/leaderboards/models) band: Tier 1 ≥ 55, Tier 2 = 40–54, Tier 3 = 25–39, Tier 4 < 25.
- **Judgment? = Yes** means the placement is my judgment: either the model had no composite index, or I moved it for a specific task after reading its benchmark breakdown.
- The index is a composite, so even the `No` rows extrapolate a general score to six tasks. That is the baseline assumption; task-specific overrides are applied only where the model's own benchmark breakdown shows a clear gap.
- The engine uses only the tier number. `src/lib/pricing/tiers.ts` mirrors this table exactly, and a test checks that every model has a sourced tier for every task type.
- **DeepSeek mid-tier gap:** DeepSeek currently sells only two models in this catalogue — V4 Pro (flagship, placed tier 2) and V4.1 Flash (small, placed tier 3) — so there is no separate DeepSeek mid-tier model to compare. If DeepSeek adds one, add its price to `PRICING_SOURCES.md` and its task placements here before ranking against it.

## Tier table

| Model | chat | class/extract | summarisation | code | RAG | agentic | Source | Judgment? |
|---|---|---|---|---|---|---|---|---|
| Claude Fable 5.2 | 1 | 1 | 1 | 1 | 1 | 1 | [AA](https://artificialanalysis.ai/models/claude-fable-5-2) (index 62) | No |
| Claude Opus 5.6 | 1 | 1 | 1 | 1 | 1 | 1 | [AA](https://artificialanalysis.ai/models/claude-opus-5-6) (index 65) | No |
| Claude Sonnet 5.6 | 1 | 1 | 1 | 1 | 1 | 1 | [AA](https://artificialanalysis.ai/models/claude-sonnet-5-6) (index 59) | No |
| GPT-6.3 Astra | 1 | 1 | 1 | 1 | 1 | 1 | [AA](https://artificialanalysis.ai/models/gpt-6-3-astra) (index 61) | No |
| Claude Opus 5.5 | 1 | 1 | 1 | 1 | 1 | 1 | [AA](https://artificialanalysis.ai/models/claude-opus-5-5) (index 55) | No |
| Gemini 4 Argon | 1 | 1 | 1 | 1 | 1 | 1 | [AA](https://artificialanalysis.ai/models/gemini-4-argon) (benchmarks; no index) | Yes |
| GPT-6.2 Sol | 2 | 2 | 2 | 2 | 2 | 2 | [AA](https://artificialanalysis.ai/models/gpt-6-2-sol) (index 54) | No |
| Claude Sonnet 5.5 | 2 | 2 | 2 | 2 | 2 | 2 | [AA](https://artificialanalysis.ai/models/claude-sonnet-5-5) (index 52) | No |
| Gemini 3.8 Flash | 2 | 2 | 2 | 2 | 2 | 3 | [AA](https://artificialanalysis.ai/models/gemini-3-8-flash) (benchmarks; no index) | Yes |
| Gemini 3.1 Pro Preview | 2 | 2 | 2 | 2 | 1 | 3 | [AA](https://artificialanalysis.ai/models/gemini-3-1-pro-preview) (benchmarks; no index) | Yes |
| Kimi K3.1 Pro | 2 | 2 | 2 | 2 | 2 | 2 | [AA](https://artificialanalysis.ai/models/kimi-k3-1-pro) (index 43) | No |
| DeepSeek V4 Pro | 2 | 2 | 2 | 2 | 2 | 3 | [AA](https://artificialanalysis.ai/models/deepseek-v4-pro) (benchmarks; no index) | Yes |
| DeepSeek V4.1 Flash | 3 | 3 | 3 | 3 | 3 | 3 | [AA](https://artificialanalysis.ai/models/deepseek-v4-1-flash) (index 38) | No |
| Claude Haiku 5.5 | 3 | 3 | 3 | 3 | 3 | 3 | [AA](https://artificialanalysis.ai/models/claude-haiku-5-5) (index 34) | No |
| Mistral Large 4 | 3 | 3 | 3 | 4 | 3 | 4 | [AA](https://artificialanalysis.ai/models/mistral-large-4) (index 24) | Yes |
| Mistral Small 4 | 3 | 3 | 3 | 4 | 4 | 4 | [AA](https://artificialanalysis.ai/models/mistral-small-4) (benchmarks; no index) | Yes |
| Qwen3.5 9B | 3 | 3 | 3 | 4 | 3 | 4 | [AA](https://artificialanalysis.ai/models/qwen3-5-9b) (benchmarks; no index) | Yes |
| GPT-6 Luna | 4 | 4 | 4 | 4 | 4 | 4 | [AA](https://artificialanalysis.ai/models/gpt-6-luna) (index 24) | No |
| Gemini 3.1 Flash-Lite | 4 | 4 | 4 | 4 | 4 | 4 | [AA](https://artificialanalysis.ai/models/gemini-3-1-flash-lite) (benchmarks; no index) | Yes |
| Ministral 3 (3B) | 4 | 4 | 4 | 4 | 4 | 4 | [AA](https://artificialanalysis.ai/models/ministral-3-3b) (benchmarks; no index) | Yes |
| Nemotron 3.5 Super VL | 4 | 4 | 4 | 4 | 4 | 4 | [AA](https://artificialanalysis.ai/models/nemotron-3-5-super-vl) (index 13) | No |

## Judgment calls, with the evidence

**Gemini 4 Argon — tier 1 everywhere.** No composite index at the time of checking, but AA's breakdown shows Terminal-Bench 4.1 58.1%, AA-LCR 79.7%, AutomationBench-AA 76.6% and HLE-Diamond 56.7%. That is flagship-class performance, and it is Google's flagship, so tier 1.

**Gemini 3.8 Flash — tier 2, agentic tier 3.** GPQA 95.3%, AA-LCR 81.3%, SciCode 56.6%, but Terminal-Bench 4.1 only 18.2%. Strong for chat, RAG and code; not frontier for long-horizon agentic work.

**Gemini 3.1 Pro Preview — tier 2, RAG tier 1, agentic tier 3.** AA-LCR 82.0% is the best long-context number in this set, so RAG gets tier 1. Terminal-Bench 4.1 is 4.0% (and Terminal-Bench 4.0 is also 4.0%), so agentic drops to tier 3. Everything else is tier 2.

**DeepSeek V4 Pro — tier 2, agentic tier 3.** GPQA 92.8%, AA-LCR 80.3% and FrontierCode 38.8% support tier 2, but Terminal-Bench 4.1 is 14.1%. Strong generalist and coder, not an agentic frontier model.

**Mistral Large 4 — tier 3 language, tier 4 code/agentic.** The AA index is 24. It is Mistral's flagship, so I keep it at tier 3 for chat, classification, summarisation and RAG. Its code and agentic benchmark breakdown is weaker, so those tasks drop to tier 4.

**Mistral Small 4 — tier 3 language, tier 4 code/RAG/agentic.** GPQA 76.9%, IFBench 48.2%, AA-LCR 49.7%, SciCode 38.8%, Terminal-Bench 4.1 0%. Fine for short classification and summarisation, not for code, long-context RAG or agents.

**Qwen3.5 9B — tier 3 language/RAG, tier 4 code/agentic.** GPQA 80.6%, AA-LCR 70.0%, IFBench 66.7%, SciCode 29.5%, Terminal-Bench 4.1 0.5%. A capable cheap model for text and retrieval, not for code or agents.

**Gemini 3.1 Flash-Lite — tier 4 everywhere.** No composite index. GPQA 82.2% and IFBench 77.2% are respectable, but SciCode 43.4% and Terminal-Bench 4.1 0.5% show its limits. It is a speed/cost model, so tier 4 is the honest default.

**Ministral 3 (3B) — tier 4 everywhere.** No composite index. A 3B edge model; tier 4 by size and positioning. It is only recommended when the user explicitly asks for the cheapest option.

## What this table is not

- Index scores are each model's best published reasoning setting (usually "Max"). Claude Sonnet 5.6 scores 59 at Max but 49 at Medium, so running it at a lower effort can drop it below the tier 1 band. Higher effort also produces more output tokens, which the calculator does not model.
- Tier placements cover text tasks only. Vision, audio and speech are out of scope.
- A tier is not a benchmark score. It is a coarse gate for "may this model replace the current one at this quality bar?", not a claim that two tier-2 models are identical.
- This is a snapshot. When prices are re-checked, tiers are re-checked too; the date above is the source date.
