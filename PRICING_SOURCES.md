# Pricing Sources

Every price in `src/lib/pricing/models.ts` is listed here with the official URL and the date it was checked. All prices are USD per 1M tokens, standard synchronous tier, global endpoint, standard-length context, unless noted. First checked 2026-12-19; every input, output and cached-input price was re-checked on 2026-12-23 with no changes, and Claude Opus 5.6 and Sonnet 5.6 were added. The Mistral and Together batch notes keep their original 2026-12-19 date.

## OpenAI

- Source: https://developers.openai.com/api/docs/pricing (rates shown are "Short" context, up to 272K input tokens; above that, "Long" rates apply to the whole request)
- GPT-6.3 Astra (`gpt-6.3-astra`): input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-23
- GPT-6.2 Sol (`gpt-6.2-sol`): input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-23
- GPT-6 Luna (`gpt-6-luna`): input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-23
- Prompt caching, cached input (read): Astra $0.40, Sol $0.10, Luna $0.01 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-23
- Prompt caching, 30-minute write: Astra $10.00, Sol $2.50, Luna $0.125 per 1M tokens (12-hour write is 2x that) — https://developers.openai.com/api/docs/pricing — checked 2026-12-23
- Batch: 50% off. Astra $4.00 / $20.00, Sol $1.00 / $5.00, Luna $0.05 / $0.25 — https://developers.openai.com/api/docs/pricing — checked 2026-12-23

## Anthropic

- Source: https://platform.claude.com/docs/en/about-claude/pricing
- Claude Fable 5.2 (`claude-fable-5-2`): input $8 / output $40 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23
- Claude Opus 5.6 (`claude-opus-5-6`): input $4 / output $20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23
- Claude Sonnet 5.6 (`claude-sonnet-5-6`): input $2 / output $10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23
- Claude Opus 5.5 (`claude-opus-5-5`): input $4 / output $20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23
- Claude Sonnet 5.5 (`claude-sonnet-5-5`): input $2 / output $10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23
- Claude Haiku 5.5 (`claude-haiku-5-5`): input $0.10 / output $0.50 per 1M tokens for prompts up to 100K tokens (over 100K: $0.50 / $2.50) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23
- Prompt caching: 5-minute write $10 / $5 / $2.50 / $0.125 and read $0.20 / $0.20 / $0.10 / $0.01 per 1M tokens (Fable 5.2 / Opus 5.6 and 5.5 / Sonnet 5.6 and 5.5 / Haiku 5.5); 1-hour write is higher — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23
- Batch: 50% off. Fable 5.2 $4 / $20, Opus 5.6 and 5.5 $2 / $10, Sonnet 5.6 and 5.5 $1 / $5, Haiku 5.5 $0.05 / $0.25 (up to 100K) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-23. The page states batch and caching discounts can be combined.

## Google (Gemini)

- Source: https://cloud.google.com/model-garden/pricing (Cloud Model Garden, global endpoint, up to 200K input tokens). This is the Google Cloud price list, not the Gemini Developer API (ai.google.dev) page; the two were not compared.
- Gemini 4 Argon (`gemini-4-argon`): input $4.00 / output $20.00 per 1M tokens (standard list price from 2026-12-01; a 50% promo ended 2026-11-30) — https://cloud.google.com/model-garden/pricing — checked 2026-12-23
- Gemini 3.1 Pro Preview (`gemini-3.1-pro-preview`): input $2.00 / output $12.00 per 1M tokens — https://cloud.google.com/model-garden/pricing — checked 2026-12-23
- Gemini 3.8 Flash (`gemini-3.8-flash`): input $1.50 / output $7.50 per 1M tokens (list price from 2027-01-01; through 2026-12-31 an introductory 50% credit makes it $0.75 / $3.75) — https://cloud.google.com/model-garden/pricing — checked 2026-12-23
- Gemini 3.1 Flash-Lite (`gemini-3.1-flash-lite`): input $0.25 (text/image/video) / output $1.50 per 1M tokens — https://cloud.google.com/model-garden/pricing — checked 2026-12-23
- Context caching, cached input (read): Argon $0.20, 3.1 Pro $0.20, 3.8 Flash $0.15, 3.1 Flash-Lite $0.025 per 1M tokens — https://cloud.google.com/model-garden/pricing — checked 2026-12-23. No separate write fee modelled; explicit caching also bills storage per token-hour.
- Batch/Flex: 50% off. Argon $2.00 / $10.00, 3.1 Pro $1.00 / $6.00, 3.8 Flash $0.75 / $3.75, 3.1 Flash-Lite $0.125 / $0.75 — https://cloud.google.com/model-garden/pricing — checked 2026-12-23

## Mistral

- Source: https://docs.mistral.ai/inference/pricing (global endpoint; regional inference adds 10%)
- Mistral Large 4 (`mistral-large-4`): input $0.70 / output $2.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-23
- Mistral Small 4 (`mistral-small-4`): input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-23
- Ministral 3 (3B) (`ministral-3-3b`): input $0.10 / output $0.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-23
- Prompt caching: cached input $0.07 for Large 4. No cached-input price is listed for Small 4 or Ministral 3 3B, so none is modelled — https://docs.mistral.ai/inference/pricing — checked 2026-12-23
- Batch: 50% discount — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-19

## DeepSeek

- Source: https://api-docs.deepseek.com/quick_start/pricing/ (peak rates; off-peak is half)
- DeepSeek V4 Pro 0813 (`deepseek-v4-pro`): input (cache miss) $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-23
- DeepSeek V4.1 Flash 1214 (`deepseek-flash`): input (cache miss) $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-23
- Context caching, cache hit: V4 Pro $0.044, V4.1 Flash $0.006 per 1M tokens. No separate cache-write fee — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-23
- Batch: no batch API discount is listed on the pricing page. The off-peak half price is time-based and not modelled — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-23
- Mid-tier gap: DeepSeek sells only two models in this catalogue — V4 Pro (flagship) and V4.1 Flash (small) — so there is no separate DeepSeek mid-tier entry to compare. Tier placements for those two models still live in `MODEL_TIERS.md`.

## Open-weight (hosted: Together AI serverless)

- Source: https://www.together.ai/pricing
- Kimi K3.1 Pro (`together-kimi-k3-1-pro`): input $2.00 / output $10.00 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-23
- NVIDIA Nemotron 3.5 Super VL (`together-nemotron-3-5-super-vl`): input $0.15 / output $0.50 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-23
- Qwen3.5 9B (`together-qwen3-5-9b`): input $0.17 / output $0.25 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-23
- Cached input: Kimi K3.1 Pro $0.20, Nemotron 3.5 Super VL $0.02 per 1M tokens. No cached price is listed for Qwen3.5 9B — https://www.together.ai/pricing — checked 2026-12-23
- Batch: Together offers discounted batch rates on "select models" but states no percentage, so none is modelled — https://www.together.ai/batch-inference — checked 2026-12-19

## Assumptions (not provider prices)

- Meterline committed capacity: flat 20% off the bill remaining after downgrade, routing, caching and batch. It applies to any positive remaining bill and is allocated proportionally across workload lines; no minimum monthly bill is assumed.
- Routing split: 70% of a line's requests go to the cheapest model within one quality tier of the stated requirement, and 30% stay on the current model for ambiguous or high-risk requests. 70/30 is a conservative default: routing is only used when its blended cost is lower than both keeping the current model and a full downgrade.
- Model selection: a replacement must have a lower list cost than the current model for that line, and plans (keep, downgrade, route) are then compared on their cost after caching and batch. This stops the engine from recommending a cheap-looking model without cached-input pricing when the current model with caching costs less. Known limit: a model with a higher list cost but better cache pricing is not recommended, although it can still appear in the top-three table.
- Cache write share: where a provider bills cache writes separately, writes are assumed to happen at least once per request. At 10 or more requests the write share is 10% of cacheable tokens and the other 90% are reads; below 10 requests the write share rises to 1 / requests (so a single request is billed as a write, not an impossible cache hit). The workload schema has no hit-rate field, so this is a stated assumption rather than a measured value.
- Caching is only recommended when it produces a positive saving of at least $0.01/month; otherwise it is reported as $0 with the reason. More generally, any lever whose marginal monthly saving is below $0.01 is skipped rather than presented as a recommendation. When caching is skipped, batch savings are computed from the uncached cost, not from a hypothetical cached cost.
- Quality tiers: see `MODEL_TIERS.md`. Tier bands, per-task placements and judgment calls are documented there with sources.
- Meterline CTA: shown once modelled monthly savings reach $1,000.

## Simplifications (known gaps, stated honestly)

- Long-context surcharges are not modelled (OpenAI above 272K input tokens, Google above 200K, Haiku 5.5 above 100K). Workloads are assumed to stay under these thresholds.
- Priority/fast tiers, regional or data-residency uplifts (typically +10%), and promotional credits are not modelled; list prices are used.
- DeepSeek peak rates are used; off-peak (weekends and most nights UTC) is 50% cheaper.
- Cache-write fees are modelled only where a provider bills them separately (OpenAI, Anthropic). Cache storage fees (Google explicit caching) are not modelled.
- DeepSeek has no separate mid-tier model in the catalogue: only flagship V4 Pro and small V4.1 Flash are sold, so there is no DeepSeek mid-tier entry in the price table.
- Models seen on the official pages but not included: OpenAI GPT-6.1 Terra ($1.00 / $5.00), Mistral 5 Flash and Nano (previews announced 2026-12-17), Gemini 3.5 Flash and 3.5 Flash-Lite, Gemini 4 Titanium ($6.00 / $30.00; no Artificial Analysis model page was found on 2026-12-23, so it has no tier source yet). Add them if a workload needs them.
