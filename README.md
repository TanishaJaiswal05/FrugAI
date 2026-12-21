# FrugAI 

<!-- 2-3 sentences: what you built and who it's for. -->
A free web app that turns a description of your LLM workload into a sourced cost breakdown: cheaper models, caching, batch and routing savings. Built for engineers and founders whose API bill keeps growing.

**Live:** <!-- TODO deployed URL -->
**Demo video:** <!-- TODO link -->

## Screenshots
<!-- TODO: 3+ screenshots in docs/screenshots/ -->
![Home](docs/screenshots/home.png)
![Results](docs/screenshots/results.png)
![Share card](docs/screenshots/share.png)

## Quick start
```bash
npm install
cp .env.example .env.local   # fill in the values below
npm run dev                  # http://localhost:3000
npm run check                # lint + type-check + tests
```

**Deploy:** import the repo into Vercel, add the environment variables, deploy.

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

The daily LLM cap is a code constant (`LIMITS.dailyLlmBudgetUsd`, $3), not an env var, so it cannot be raised by a misconfigured environment.

## Decisions
<!-- TODO: 5 trade-offs you made and why. Add one each time you make a real choice. -->
1. **Fail closed when Redis is down (AI off) instead of fail open (AI still calls the LLM).** Rate limiting and the daily spend cap both live in Redis. If Redis is unreachable, calling the LLM would mean calling it with no guard, so `/api/intake` answers 503 with the manual fallback and never contacts the provider. The cost is that a Redis outage disables AI intake even though the provider key is fine; the benefit is that no failure mode can spend unbounded money. The manual form, examples and results page never depend on Redis, so the visitor still gets a full estimate.
2. **Reserve the worst-case cost before the call instead of counting spend afterwards.** A post-hoc counter lets concurrent requests all pass the same check and then all spend, and it lets a crashed request spend without ever being counted. Reserving `estimated input + max output` atomically in Redis makes the cap a hard ceiling, then reconciliation refunds the unused difference when the provider reports usage. The cost is that in-flight and failed calls hold budget conservatively (a timed-out call keeps its reservation until the reservation expires), so the tool may pause slightly earlier than the true spend. We chose the conservative direction because the requirement is a hard $5/day ceiling and the app cap is $3.
3. 
4. 
5. 

## Project docs
[ARCHITECTURE](ARCHITECTURE.md) · [BUILD_LOG](BUILD_LOG.md) · [RETRO](RETRO.md) · [TESTS](TESTS.md) · [PRICING_SOURCES](PRICING_SOURCES.md) · [MODEL_TIERS](MODEL_TIERS.md) · [PROMPTS](PROMPTS.md) · [GTM](GTM.md) · [UNIT_ECONOMICS](UNIT_ECONOMICS.md) · [CUSTOMER_CONVERSATIONS](CUSTOMER_CONVERSATIONS.md) · [LANDING_COPY](LANDING_COPY.md) · [METRICS](METRICS.md)
