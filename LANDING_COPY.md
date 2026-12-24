# Landing Copy

**Hero headline (10 words or fewer):** Your LLM bill has a floor. Find it.

**Subheadline (25 words or fewer):** Describe your workload in plain English and see cheaper models, caching, batch and routing savings, with sources for every price.

**Primary CTA:** Get my free savings report

*Microcopy under CTA:* No login. Your report appears instantly; email is only asked when you save, share or request a call.

## Social proof (MOCKED)

> **MOCKED. These are layout placeholders, not real testimonials.** They stay off the live page until real users give permission to be quoted.

- **MOCKED:** "Sample quote about a saving the user found." — Head of Engineering, Seed-stage SaaS
- **MOCKED:** "Sample quote about trusting the sources." — Founding engineer, Series A SaaS

What the live page uses today is checkable proof instead: 21 models from 6 providers, every price linked to an official page, and the date it was checked.

## FAQ

1. **How accurate is this?**
   Costs are deterministic arithmetic from published per-token prices checked on 2026-12-23 and linked in [PRICING_SOURCES.md](PRICING_SOURCES.md). It is an estimate, not a provider quote. It assumes cache writes are 10% of cacheable tokens (at 10+ requests/month), a 70/30 routing split, published batch discounts, and a flat 20% committed-capacity discount on any positive remaining bill. Your real bill also depends on token counts, long-context surcharges, cache storage fees, minimums and contract terms. Quality tiers are sourced judgments per task type in [MODEL_TIERS.md](MODEL_TIERS.md); validate a shortlisted model on a sample of your real traffic before migrating.

2. **Is my data stored?**
   Workload drafts stay in your browser's localStorage. Nothing is sent to our server unless you share a report, save your email, or request a call; then the workload lines (and, when you give your email, email, optional company, role and monthly spend band) are stored in Supabase. Public report links contain only models, volumes and savings — never email or company. Plain-English intake sends your description to the configured LLM provider for extraction and FrugAI does not log or store it. Price-drop signup stores your request and sends one confirmation email; automated price-drop alerts are not live yet.

3. **Do I need an account? Can I use it without AI?**
   No login is required, and the manual form and results page work fully with AI turned off. Plain-English intake is optional: it only turns your description into form fields, which you review and edit before any cost is calculated.

4. **Where do the prices and quality tiers come from?**
   Every price cites an official provider pricing page with the date checked in [PRICING_SOURCES.md](PRICING_SOURCES.md). Quality tiers per task type cite benchmarks, leaderboards or provider docs in [MODEL_TIERS.md](MODEL_TIERS.md), with judgment calls noted. Shared reports recalculate using the current price list, so numbers can change when prices are updated.

5. **What happens if I share a report or ask for a Meterline call?**
   Sharing creates a public URL with an unguessable ID and a dynamic link-preview image showing your modelled savings; anyone with the link can see the workload lines and savings, but no contact details. Reports with at least $1,000/month in modelled savings show a Meterline call option, and saving your email triggers a confirmation email linking to the report. Low-savings reports say so honestly and offer the price-drop list instead.
