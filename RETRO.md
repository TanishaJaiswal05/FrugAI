# Retro

<!-- Each answer: 150-400 words. Jot notes here DURING the week, polish on Day 6. -->

## 1. The hardest bug: what I suspected, tried, and what worked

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

## 5. Self-rating (1-10, one sentence of reasoning each)
- Discipline: 
- Code quality: 
- Design sense: 
- Problem-solving: 
- Product thinking: 
