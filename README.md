# FrugAI (working title)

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
| `LLM_API_KEY`, `LLM_MODEL` | LLM used only for plain-English intake |
| `DAILY_LLM_BUDGET_USD` | Hard daily spend cap (default 3) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Leads and reports storage |
| `RESEND_API_KEY`, `EMAIL_FROM` | Transactional email |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Rate limiting and spend counter |

## Decisions
<!-- TODO: 5 trade-offs you made and why. Add one each time you make a real choice. -->
1. 
2. 
3. 
4. 
5. 

## Project docs
[ARCHITECTURE](ARCHITECTURE.md) · [BUILD_LOG](BUILD_LOG.md) · [RETRO](RETRO.md) · [TESTS](TESTS.md) · [PRICING_SOURCES](PRICING_SOURCES.md) · [MODEL_TIERS](MODEL_TIERS.md) · [PROMPTS](PROMPTS.md) · [GTM](GTM.md) · [UNIT_ECONOMICS](UNIT_ECONOMICS.md) · [CUSTOMER_CONVERSATIONS](CUSTOMER_CONVERSATIONS.md) · [LANDING_COPY](LANDING_COPY.md) · [METRICS](METRICS.md)
