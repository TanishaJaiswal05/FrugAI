import { z } from "zod";
import { isValidEmail } from "../leads/schema";

/**
 * Minimal Resend transactional email client over HTTP. Server-only.
 * The API key never reaches the client bundle, logs or error messages.
 */

export interface ResendConfig {
  apiKey: string;
  from: string;
}

export type Env = Record<string, string | undefined>;

const DEFAULT_TIMEOUT_MS = 5_000;

function isValidFrom(value: string): boolean {
  if (value.length > 320 || /[\r\n]/.test(value)) return false;
  const bracketed = /^[^<>]{1,120}<([^<>]+)>$/.exec(value);
  return isValidEmail(bracketed ? bracketed[1].trim() : value);
}

/**
 * Read Resend credentials. Returns null when either value is missing or the
 * sender is not a plausible address; callers then skip sending and report that
 * the confirmation email was not sent.
 */
export function readResendConfig(env: Env = process.env): ResendConfig | null {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.EMAIL_FROM?.trim();
  if (!apiKey || !from || !isValidFrom(from)) return null;
  return { apiKey, from };
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailClient {
  send(message: EmailMessage): Promise<{ id: string }>;
}

export class ResendError extends Error {
  constructor(readonly reason: "http" | "malformed" | "timeout") {
    // Generic on purpose: provider bodies could echo the recipient address.
    super(`Email request failed: ${reason}`);
    this.name = "ResendError";
  }
}

export interface ResendClientOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const SendResponseSchema = z.object({ id: z.string().min(1) });

export function createResendClient(
  config: ResendConfig,
  options: ResendClientOptions = {},
): EmailClient {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  return {
    async send(message) {
      let response: Response;
      try {
        response = await fetchImpl("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: config.from,
            to: [message.to],
            subject: message.subject,
            text: message.text,
            html: message.html,
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        if (
          (error instanceof DOMException && error.name === "AbortError") ||
          (error instanceof Error && error.name === "TimeoutError")
        ) {
          throw new ResendError("timeout");
        }
        throw new ResendError("http");
      }

      if (!response.ok) throw new ResendError("http");

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new ResendError("malformed");
      }
      const parsed = SendResponseSchema.safeParse(payload);
      if (!parsed.success) throw new ResendError("malformed");
      return { id: parsed.data.id };
    },
  };
}
