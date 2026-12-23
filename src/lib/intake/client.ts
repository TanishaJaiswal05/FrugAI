import { z } from "zod";
import { LIMITS } from "../guards/limits";
import type { IntakeConfig } from "./config";

/**
 * Provider-agnostic client for an OpenAI-compatible chat completions
 * endpoint. Server-only: the key never reaches the client bundle.
 *
 * The client is injectable (`LlmClient`) so the route can be tested without
 * network calls. It never logs the key, the prompt or the completion.
 */

export interface LlmRequest {
  system: string;
  user: string;
}

export interface LlmUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface LlmCompletion {
  text: string;
  /** null when the provider did not report usage. */
  usage: LlmUsage | null;
}

export type LlmFailureReason = "timeout" | "http" | "malformed";

export class LlmError extends Error {
  constructor(readonly reason: LlmFailureReason) {
    // Generic on purpose: error messages can end up in logs.
    super(`LLM request failed: ${reason}`);
    this.name = "LlmError";
  }
}

export interface LlmClient {
  complete(request: LlmRequest): Promise<LlmCompletion>;
}

const CompletionSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({ content: z.string() }),
      }),
    )
    .min(1),
  usage: z
    .object({
      prompt_tokens: z.number().int().nonnegative().optional(),
      completion_tokens: z.number().int().nonnegative().optional(),
    })
    .optional(),
});

/**
 * OpenAI's current models count hidden reasoning tokens against the output cap
 * and deprecate max_tokens, so extraction there runs with reasoning off and no
 * custom temperature. Groq's gpt-oss models also hide reasoning tokens inside
 * the output cap, but reject reasoning_effort "none", so they run at the lowest
 * supported effort with max_completion_tokens. Other OpenAI-compatible servers
 * get the classic fields.
 */
function generationLimits(baseUrl: string, model: string) {
  const host = new URL(baseUrl).hostname;
  if (host === "api.openai.com") {
    return {
      max_completion_tokens: LIMITS.maxOutputTokens,
      reasoning_effort: "none",
    };
  }
  if (host === "api.groq.com" && /gpt-oss/i.test(model)) {
    return {
      max_completion_tokens: LIMITS.maxOutputTokens,
      reasoning_effort: "low",
      temperature: 0,
    };
  }
  return { max_tokens: LIMITS.maxOutputTokens, temperature: 0 };
}

export function createLlmClient(
  config: IntakeConfig,
  fetchImpl: typeof fetch = fetch,
): LlmClient {
  return {
    async complete({ system, user }) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), LIMITS.llmTimeoutMs);

      try {
        const response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: config.model,
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
            ...generationLimits(config.baseUrl, config.model),
            ...(config.responseFormat === "json_object"
              ? { response_format: { type: "json_object" } }
              : {}),
          }),
          signal: controller.signal,
        });

        if (!response.ok) throw new LlmError("http");

        let payload: unknown;
        try {
          payload = await response.json();
        } catch {
          throw new LlmError(controller.signal.aborted ? "timeout" : "malformed");
        }

        const parsed = CompletionSchema.safeParse(payload);
        if (!parsed.success) throw new LlmError("malformed");

        const usage = parsed.data.usage;
        const inputTokens = usage?.prompt_tokens;
        const outputTokens = usage?.completion_tokens;

        return {
          text: parsed.data.choices[0].message.content,
          usage:
            inputTokens != null && outputTokens != null
              ? { inputTokens, outputTokens }
              : null,
        };
      } catch (error) {
        if (error instanceof LlmError) throw error;
        throw new LlmError(controller.signal.aborted ? "timeout" : "http");
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
