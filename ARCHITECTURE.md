# Architecture

## System diagram
```mermaid
flowchart LR
  U[Visitor] --> F[Next.js UI: workload form]
  U -->|plain English| I[/api/intake/]
  I --> G[Guards: rate limit, length, daily spend cap]
  G --> L[LLM: JSON output]
  L --> V[Zod validation]
  V -->|ok| R[Review and edit screen]
  V -->|fail / cap hit| F
  F --> E[Cost engine: deterministic]
  R --> E
  E --> P[Results page]
  P --> S[(Supabase: reports, leads)]
  P --> M[Resend email]
  S --> O[/report/id + OG image/]
```
<!-- TODO: refine as you build. -->

## Data flow: plain-English input to final report
<!-- TODO -->

## Why this stack
<!-- TODO: Next.js + TypeScript, Supabase, Upstash, Resend, Zod. Justify each. -->

## How LLM cost and latency are bounded
<!-- TODO: see src/lib/guards/limits.ts. Describe cap, timeout, max tokens, what happens when the cap is hit. -->

## What changes at 10,000 reports a day
<!-- TODO -->
