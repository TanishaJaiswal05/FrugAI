/**
 * Server-only configuration for the intake model.
 *
 * The model's per-token prices are NOT hard-coded from memory. They must be
 * supplied through env, together with the official pricing page and the date
 * it was checked. If any of those are missing, AI intake stays off and the
 * app falls back to the manual form. That is deliberate: an unpriced model
 * cannot be capped, and an uncapped LLM key is not allowed.
 *
 * VERIFY BY HAND: fill LLM_INPUT_USD_PER_MTOK / LLM_OUTPUT_USD_PER_MTOK from
 * the provider's official pricing page, and record that page in
 * LLM_PRICING_SOURCE_URL + LLM_PRICING_CHECKED_ON.
 */

export interface IntakePricing {
  inputPerMTok: number;
  outputPerMTok: number;
  sourceUrl: string;
  /** ISO date (YYYY-MM-DD) the prices were checked on the official page. */
  checkedOn: string;
}

export type ResponseFormat = "json_object" | "none";

export interface IntakeConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  responseFormat: ResponseFormat;
  pricing: IntakePricing;
}

function isHttpsUrl(raw: string): boolean {
  try {
    return new URL(raw).protocol === "https:";
  } catch {
    return false;
  }
}

/** Accept only a real calendar date in YYYY-MM-DD form. */
function isIsoDate(raw: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const date = new Date(`${raw}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === raw
  );
}

const DEFAULT_BASE_URL = "https://api.openai.com/v1";

function positiveNumber(raw: string | undefined): number | null {
  if (!raw || raw.trim() === "") return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

export type Env = Record<string, string | undefined>;

/**
 * Resolve the intake config from env. Returns null when the feature is not
 * fully configured; the route then answers with the manual fallback.
 */
export function readIntakeConfig(env: Env = process.env): IntakeConfig | null {
  const apiKey = env.LLM_API_KEY?.trim();
  const model = env.LLM_MODEL?.trim();
  if (!apiKey || !model) return null;

  const baseUrl = (env.LLM_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(
    /\/+$/,
    "",
  );
  // HTTPS everywhere, plus plain HTTP for a local model server during dev.
  const isHttps = /^https:\/\//i.test(baseUrl);
  const isLocalHttp =
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(baseUrl);
  if (!isHttps && !isLocalHttp) return null;

  const inputPerMTok = positiveNumber(env.LLM_INPUT_USD_PER_MTOK);
  const outputPerMTok = positiveNumber(env.LLM_OUTPUT_USD_PER_MTOK);
  const sourceUrl = env.LLM_PRICING_SOURCE_URL?.trim() ?? "";
  const checkedOn = env.LLM_PRICING_CHECKED_ON?.trim() ?? "";

  if (inputPerMTok === null || outputPerMTok === null) return null;
  if (!sourceUrl || !isHttpsUrl(sourceUrl)) return null;
  if (!isIsoDate(checkedOn)) return null;

  const responseFormat: ResponseFormat =
    env.LLM_RESPONSE_FORMAT?.trim() === "none" ? "none" : "json_object";

  return {
    baseUrl,
    apiKey,
    model,
    responseFormat,
    pricing: { inputPerMTok, outputPerMTok, sourceUrl, checkedOn },
  };
}
