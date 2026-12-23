# Unit Economics

Every number below is a **labelled planning assumption**, not observed data. Replace them with real contract terms and conversation notes as they arrive. The point is to show the arithmetic and the conditions under which the funnel works.

## What a converted customer is worth to Meterline

Assumption: an average Meterline committed-use customer commits **$6,000/month for 12 months = $72,000 ACV**. Assumption: Meterline's gross margin on committed capacity is **20%** after its cost of capacity and the customer's discount, giving **$1,200/month and $14,400/year in gross profit**. Assuming a 24-month average retention, lifetime gross profit is about **$28,800** before support and sales compensation. Payback math below uses the conservative one-year $14,400 figure. If the real average contract is $2,000/month instead, gross profit is $4,800/year and every CAC ceiling below falls by 3×.

## CAC per channel in the GTM plan

All four GTM channels spend **$0 cash**; CAC is operator time valued at an assumed **$60/hour**. The first-100-users plan implies:

| Channel | Reports | Hours | Cost | Report → call | Call → customer | Customers | CAC |
|---|---:|---:|---:|---:|---:|---:|---:|
| Show HN / launch posts | 40 | 8 | $480 | 3% | 20% | 0.24 | $2,000 |
| Community answers | 25 | 10 | $600 | 4% | 25% | 0.25 | $2,400 |
| Direct outreach / X DMs | 20 | 12 | $720 | 8% | 25% | 0.40 | $1,800 |
| Meterline AE pre-call audits | 15 | 6 | $360 | 30% | 30% | 1.35 | $267 |
| **Blended** | **100** | **36** | **$2,160** | **8.3%** | **27%** | **2.24** | **~$964** |

Cash cost per report is $0; fully loaded it is $21.60. Blended CAC is $2,160 / 2.24 = **$964**, against $14,400 first-year gross profit: payback under one month of gross profit and roughly 15:1 first-year gross-profit-to-CAC (about 7:1 on cold channels alone, where 0.89 customers cost $1,800, or ~$2,022 each).

## Conversion rates needed: report → call → paying

Blended plan: **8.3% report → call**, **27% call → paying**, so **2.2% report → paying** (about 1 paying customer per 45 completed reports). Break-even is far lower: with a $14,400 first-year gross profit, the maximum affordable CAC is $14,400, which at $21.60/report allows report → paying as low as **0.15% (1 in 667)**. A practical warning line is **0.5% report → paying**: that is ~$4,320 CAC and roughly 3.6 months of gross-profit payback, still viable but dependent on the AE channel. If call → paying is under 15% and report → call is under 2%, cold traffic is not working and should be paused.

## What must be true for $1M ARR in 18 months

$1M ARR ÷ $72,000 ACV = **13.9, so ~14 active customers** at the assumed contract size. With assumed 1.5% monthly logo churn (~17% annually), adding roughly one new paying customer per month compounds to about 16 active customers by month 18 (sum of 18 monthly retention factors ≈ 15.9). At 2.2% blended report → paying, one new customer per month needs **~45 completed reports/month**; growth to 1.5–2 customers/month in the second year needs **~70–90 reports/month**.

For that to hold: (1) **contract size** — average committed spend stays near $6k/month; at $2k/month the target becomes ~50 active customers and roughly 3–4× the report volume; (2) **Meterline channel works** — two AEs send ~100 audits/month and AE-sourced report → paying stays above 5%; (3) **retention** — logo churn stays at or below 1.5%/month; (4) **delivery cost stays near free** — current storage/email/Redis tiers and the $3/day LLM cap keep tool COGS under ~$100/month, so it does not consume gross profit; (5) **sales capacity** — AEs can close about one deal per month each alongside the free audit. If contract size or AE conversion misses, the same report volume cannot reach $1M ARR without either larger contracts or a paid acquisition channel.
