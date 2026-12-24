# Retro

<!-- Each answer: 150-400 words. Jot notes here DURING the week, polish on Day 6. -->

## 1. The hardest bug: what I suspected, tried, and what worked

The hardest bug was in the cost engine: it could recommend a switch that cost more than staying put.

It took several fixes on Day 6 to reach the cause. The first ones corrected symptoms in the same code. Batch savings used the wrong base cost when caching was skipped, and the top-three model list ignored the caching and batch rules the main engine followed. Both were real bugs, but the recommendation could still be wrong.

The pre-submission audit with Claude Code found the root cause. The engine picked a model on list price first and applied caching afterwards. A model with a slightly lower list price but no cached-input price could win, even though caching made the current model cheaper.

For example, take 100,000 requests a month on Claude Haiku 5.5, with 5,000 input tokens, 300 output tokens and 90% repeated prompt. The old engine switched it to Ministral 3 (3B) for $42.40 a month. Keeping Haiku with caching costs $23.74.

The fix compares keep, downgrade and route on their cost after caching and batch. A new test runs every model, task and quality level and fails if a plan ever costs more than optimising the current model.

The existing tests passed throughout, because they checked that savings added up, not that the advice was the cheapest option.

## 2. A decision I reversed, and what changed my mind

I first tried the OpenAI API for the plain-English intake, then shifted to the Groq API.

On Day 4 I built the intake client with OpenAI as the default. By Day 6 it still had not produced one live extraction. My OpenAI account had no credits, so every request fell back to the manual form. The app looked healthy because the fallback worked, but the required AI feature had never run against a real model.

That changed my mind. A working intake mattered more than staying with my first provider. I moved to Groq, running `openai/gpt-oss-120b`. The client already used an OpenAI-compatible endpoint with the URL, key and model in environment variables, so most of the switch was configuration.

It was not a pure drop-in. `gpt-oss` counts hidden reasoning tokens against the output limit, and Groq rejects the `reasoning_effort: "none"` setting I used for OpenAI. I set it to `"low"` for Groq, raised the output limit from 800 to 2,048 tokens and added a test. The $3 daily spend cap stayed the same.

Live intake worked on 24 December. Next time I would make one real API call on the day I build the feature, not three days later.

## 3. How my intake prompt evolved (one input that broke an early version, and the fix)

The first version, written on Day 4, focused on shape and safety: return only JSON, use `null` instead of guessing, list anything worked out from context as `inferred`, and treat the description as data, not instructions. Until 24 December it had only been tested with mocked answers.

The first live runs, done with Claude Code, showed what the mocks could not. This input broke it:

> "Claude Sonnet 5.6 writes code reviews for our 25 engineers, roughly 60 PRs per working day..."

The answer was valid JSON and passed the schema, but it said 33,000 requests a month. The model had multiplied 25 engineers × 60 PRs × 22 working days. The right answer is 60 × 22 = 1,320, so the bill would have been 25 times too high.

The prompt said how to read "40k" but not how to turn daily volumes into monthly ones, or whether a number was for the team or per person. Version 2 gives a conversion for each period, says a volume is the team's total unless the text says "each" or "per person", and includes this case as an example.

After deploying it, I ran the same input twice and got 1,320 both times. That is weaker proof than it looks, because the example is now in the prompt. Different wording still needs testing.

The lesson is that a schema checks the shape of an answer, not whether it is true. That is why the user reviews every field before any cost is calculated.

## 4. How I used AI coding tools (which, for what, what I didn't trust them with, one time they were wrong and I caught it)

I used Claude Code for most of the build: code, tests, debugging, documentation and testing the live site. Many commits carry its co-author line. It also drafted this answer, the first answer and the ratings below from the git history and session logs, at my request.

I set limits in the project's CLAUDE.md. It could not write a model price from memory: every price needs an official page and a check date. It could not invent customer conversations, quotes, hours or metrics. In the product itself, AI only turns a description into form fields. The cost maths is ordinary tested code.

The clearest time it was wrong was the interface. On Day 7 I found the app too text-heavy, and Claude Code produced a stripped-down redesign. It passed its checks, but I did not like the result and went back to the card design with shorter copy. Later that day it built another redesign with a staircase chart and dark mode. I rejected the staircase as well, and the version that followed was set aside, not shipped.

Automated checks can confirm that a page is accessible and fast. They cannot say whether it looks good, so I had to look at it myself.

## 5. Self-rating (1-10, one sentence of reasoning each)
- Discipline: 6/10. I committed on six different days and kept a build log, but testing against the live services waited until the last two days, and that is when several problems appeared.
- Code quality: 8/10. The cost engine is separate, typed and deterministic, with 203 automated tests across the project, though the Redis scripts are only tested against a fake copy.
- Design sense: 6/10. I could tell when the interface was too text-heavy and rejected versions that did not work, but it took several redesigns in one day to reach the current one.
- Problem-solving: 7/10. The model-selection and intake bugs were fixed at the cause and covered by tests, but the first engine fixes only treated symptoms.
- Product thinking: 7/10. FrugAI says so when there is little to save and works without AI or a login, but I collected user feedback late, so it shaped the finish more than the core idea.
