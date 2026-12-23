# Go-to-Market

## Exact target user

**Head of Engineering or founding CTO at a Seed–Series A B2B SaaS company (10–50 people, 3–15 engineers) already running an LLM feature in production.** They own the cloud/API budget and feel the invoice directly; the secondary user is the founding or platform engineer who would implement a model swap. Not "AI startups" in general: teams with paying customers, steady traffic, and a monthly model bill large enough that a 20–40% cut matters.

## The moment

They need FrugAI when the first real-traffic bill arrives after launch, when a usage spike turns a $300 invoice into a $3,000 one, or when a model price change or annual renewal forces a "should we switch?" review. Common searches: "reduce OpenAI API bill", "GPT-4o vs GPT-4o mini cost", "OpenAI prompt caching pricing", "LLM API cost calculator", "batch API discount", "cheaper model for classification". The tool must answer that question in under two minutes without a login.

## Where they spend time

Hacker News (Show HN and pricing/cost threads), r/LocalLLaMA and r/ExperiencedDevs, Latent Space Discord, MLOps Community Slack, the AI Engineer newsletter, TLDR AI and Ben's Bites, and AI-infrastructure X lists (LLM cost, evals, inference). These are places where people post real bills and ask for a second opinion, so a useful report is native content — not an ad.

## First 100 users in 30 days, no paid budget

Goal: **100 completed reports**, not signups.

- **Week 1 — launch (target 40 reports).** Publish a Show HN and an X/LinkedIn thread with one worked example (a support bot plus a nightly tagging job) and the public share link. Post the same example in two communities that allow tool posts, with the method and assumptions in the post.
- **Weeks 2–3 — answer live cost questions (target 35 reports).** Reply to existing "why is my LLM bill so high" threads on HN and Reddit with a specific lever (caching on repeated system prompts, batch for nightly jobs) and link the calculator only as a footnote. DM 40 founders or engineering leads who publicly mention token spend and offer to run the estimate with them in 10 minutes.
- **Week 4 — close the loop (target 25 reports).** Ask every user who shared a report to post the link in their team Slack; run the Meterline channel below. Tag every report with a UTM source so channel conversion is measurable from day one.

## One channel only Meterline could use

**Meterline's own sales team as a pre-call audit.** Account executives already speak to teams spending $5k+/month on LLM APIs and negotiating committed capacity. Before each discovery call, the AE sends the prospect a FrugAI estimate built from the prospect's rough workload, then walks through the modelled committed-use saving on the call. Only Meterline has the prospect list and the contract conversation; the estimate makes the first call more useful instead of more salesy. Target: two AEs sending ten audits a week. Every report already shows a flat 20% committed-capacity line, so the product and the sales motion tell the same story.

## What good week-1 numbers look like

These are targets, not results:

- **40+ completed reports** in seven days, matching the week 1 launch target above; under 15 means positioning or distribution is wrong.
- **30%+ share or save rate** (share link created or email saved) — evidence the report is worth keeping.
- **8+ reports showing over $1,000/month in savings** — enough to test the Meterline call offer.
- **25%+ of those high-savings users** book a call or leave their email.
- **3+ users agree to a 10-minute follow-up conversation** so the roadmap is informed by real workflows.
- **AI intake fallback under 10%** and no spend-cap breach; the manual form carries any failure cleanly.
