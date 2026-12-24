# Customer Conversations

<!-- 3 REAL conversations, 10-15 min each, with people who pay for LLM APIs. 150-300 words each. Invented interviews = instant rejection. -->

## 1. Neel Sapariya
- **Role / company stage:** Lead Software Engineer, PRYM Aerospace
- **Approx. monthly LLM spend:** about 8,300 a month (1,00,000 per year)
- **Quotes:**
  - "remove www, its old"
  - "ohh API is protected"
  - "difficult to navigate need better UX"
- **Most surprising thing they said:** He noticed the API protection even though it is a backend guard rather than a visible feature.
- **What it changed in my product:**
  - **Domain:** the `www` address now redirects to `frugai.shop`, and the docs use the new address.
  - **UI and navigation:** his feedback on navigation led to shorter copy and one start screen, with a chart of the bill in place of repeated stat cards. Sharing, email and contact forms moved into dialogs, and the assumptions now sit behind a click.
  - **API protection:** no code change, because it was already in place and working; having a visitor notice it confirmed the guard is worth keeping visible in the product docs.

## 2. Abhay Gite
- **Role / company stage:** Founder, Urbanrize 
- **Approx. monthly LLM spend:** about 2,900 a month (35,000 per year)
- **Quotes:**
  - "UI looks Text heavy"
  - "intake is mis reading text"
  - "good job"
- **Most surprising thing they said:** Even after calling the UI text-heavy and reporting that intake misread his description, he ended with "good job" — the criticism was specific and fixable rather than a rejection of the tool.
- **What it changed in my product:**
  - **UI:** the pages were rewritten with much shorter copy and rebuilt around one start screen, with a chart of the bill replacing repeated stat cards. Sharing, email and contact forms moved into dialogs, and the assumptions sit behind a click.
  - **Plain English intake:** the prompt was changed twice. It no longer multiplies a team's total by the number of people, and it reads "every night" as a daily volume. Unknown token counts can be filled with typical values that are marked as assumed.
  - **Validation:** his closing "good job" showed the direction was right, so the rewrite stayed focused on copy and intake accuracy instead of changing the product's scope.

## 3. Ayush Jaiswal
- **Role / company stage:** Intern, Flextrade
- **Approx. monthly LLM spend:** about 2,100 a month (25,000 per year)
- **Quotes:**
  - "tested rate limiting"
  - "UI looks promising"
  - "5 cut chart is good"
- **Most surprising thing they said:** He tested rate limiting on his own, even though it is an invisible backend guard; most visitors only try the visible form.
- **What it changed in my product:**
  - **Rate limiting and API protection:** no change, because both were already in place. His test confirmed the limits work for a visitor who actively probes them.
  - **UI:** his reaction to the single-screen layout and the 5-cut chart confirmed the chart should stay the main visual instead of returning to repeated stat cards.
  - **Scope:** because he called the UI promising without asking for more pages, I kept the flow focused on intake, the bill chart and the report instead of adding new screens.
