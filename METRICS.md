# Metrics

## North Star metric

**Qualified savings reports delivered per month** — completed FrugAI reports showing at least **$1,000/month in modelled savings** for a target-profile workload.

Why this and not DAU: a team evaluates its LLM stack when a bill jumps, a model is released, or a contract renews — realistically a few times a year. Daily active users would mostly measure idle curiosity and would push the team toward engagement features nobody needs. A qualified report is the moment the tool creates real value (a concrete, sourced savings case) and the moment Meterline gets a sales-qualified signal. It aligns product, GTM, and revenue in one number.

## Three input metrics

1. **Targeted sessions** from GTM channels (UTM-tagged Hacker News, community, X, direct, Meterline AE links). Qualified report volume cannot grow without relevant traffic; this separates "more people" from "better conversion".
2. **Completion rate** — completed reports ÷ sessions that start the workload form (or plain-English intake). Low completion points to form friction, unclear trust signals, or intake fallbacks.
3. **High-savings report → call rate** — call booked or lead submitted from reports showing ≥$1,000/month savings. This is the business outcome of a qualified report and feeds Meterline pipeline; share/save rate is a secondary loop metric that drives new sessions.

Roughly: qualified reports = targeted sessions × completion rate × share of workloads clearing the $1,000 threshold; booked calls = qualified reports × report → call rate. Track the threshold share as a mix diagnostic so a traffic-quality problem is not mistaken for a product problem.

## What to instrument first

Per-report funnel events keyed by an anonymous report id: **source/UTM and referrer, intake method (manual vs AI, plus fallback reason category), report completed, modelled savings band ($0–49 / $50–999 / $1,000+), share link created, lead submitted and report id created, and email-sent status.** Never log raw workload descriptions or email bodies. The share and lead tables already store report and lead rows; add explicit funnel events and UTM capture before scaling GTM, because without channel attribution CAC per channel cannot be checked against the unit-economics plan.

## What number would change direction

After four weeks or **300 completed reports**, if the **high-savings report → call rate is below 5%** — or fewer than five Meterline-qualified leads arrive in a month — stop broad distribution and run ten user conversations to find out whether the savings are not believable, not actionable, or too small. Separately, if plain-English intake fallback exceeds **15%** or form completion falls below **25%**, fix intake and trust signals before adding traffic. If completed reports are high but fewer than 10% clear $1,000/month in savings, the targeting is wrong, not the calculator.
