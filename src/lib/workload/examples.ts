import type { WorkloadDraft } from "./form";

export interface WorkloadExample {
  id: string;
  name: string;
  summary: string;
  draft: WorkloadDraft;
}

/**
 * One-click sample workloads. They are ordinary validated drafts; the form
 * copies one into state + local storage and opens the results page.
 */
export const EXAMPLE_WORKLOADS: WorkloadExample[] = [
  {
    id: "support-copilot",
    name: "Support copilot",
    summary: "Chat plus high-volume ticket triage — large enough to reach the Meterline CTA.",
    draft: {
      lines: [
        {
          id: "line-1",
          label: "Customer support chat",
          provider: "openai",
          modelId: "gpt-6.2-sol",
          requestsPerMonth: "100000",
          avgInputTokens: "2000",
          avgOutputTokens: "500",
          repeatedPrefixShare: "50",
          batchableShare: "20",
          taskType: "chat",
          quality: "good_enough",
        },
        {
          id: "line-2",
          label: "Ticket triage",
          provider: "openai",
          modelId: "gpt-6.2-sol",
          requestsPerMonth: "120000",
          avgInputTokens: "900",
          avgOutputTokens: "120",
          repeatedPrefixShare: "20",
          batchableShare: "80",
          taskType: "classification_extraction",
          quality: "cheapest",
        },
      ],
    },
  },
  {
    id: "rag-assistant",
    name: "RAG docs assistant",
    summary: "Frontier document Q&A with prompt caching, plus nightly batch summaries.",
    draft: {
      lines: [
        {
          id: "line-1",
          label: "Docs Q&A",
          provider: "anthropic",
          modelId: "claude-opus-5-5",
          requestsPerMonth: "25000",
          avgInputTokens: "5000",
          avgOutputTokens: "500",
          repeatedPrefixShare: "70",
          batchableShare: "0",
          taskType: "rag_qa",
          quality: "frontier",
        },
        {
          id: "line-2",
          label: "Nightly re-index summaries",
          provider: "google",
          modelId: "gemini-3.8-flash",
          requestsPerMonth: "8000",
          avgInputTokens: "12000",
          avgOutputTokens: "800",
          repeatedPrefixShare: "10",
          batchableShare: "100",
          taskType: "summarisation",
          quality: "cheapest",
        },
      ],
    },
  },
  {
    id: "small-internal-tool",
    name: "Small internal tool",
    summary: "A modest bill where the saving is real but under $50/month.",
    draft: {
      lines: [
        {
          id: "line-1",
          label: "Internal FAQ bot",
          provider: "openai",
          modelId: "gpt-6.2-sol",
          requestsPerMonth: "2000",
          avgInputTokens: "1500",
          avgOutputTokens: "300",
          repeatedPrefixShare: "0",
          batchableShare: "0",
          taskType: "chat",
          quality: "good_enough",
        },
      ],
    },
  },
  {
    id: "lean-classifier",
    name: "Already-lean classifier",
    summary: "Already on a cheap capable model — the engine says so instead of inventing savings.",
    draft: {
      lines: [
        {
          id: "line-1",
          label: "Support ticket classifier",
          provider: "mistral",
          modelId: "ministral-3-3b",
          requestsPerMonth: "20000",
          avgInputTokens: "500",
          avgOutputTokens: "50",
          repeatedPrefixShare: "0",
          batchableShare: "0",
          taskType: "classification_extraction",
          quality: "cheapest",
        },
      ],
    },
  },
];

export function findExample(id: string): WorkloadExample | undefined {
  return EXAMPLE_WORKLOADS.find((example) => example.id === id);
}
