export type Env = Record<string, string | undefined>;

/**
 * Public base URL used in emails and metadata. NEXT_PUBLIC_SITE_URL wins when
 * it is a real HTTPS URL. If it is missing or still localhost on Vercel, use
 * the production domain Vercel provides, so link previews never point at
 * localhost. Local development falls back to localhost.
 */
export function readSiteUrl(env: Env = process.env): string {
  const raw = env.NEXT_PUBLIC_SITE_URL?.trim();
  const vercelDomain = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const fallback = vercelDomain
    ? `https://${vercelDomain}`
    : "http://localhost:3000";
  if (!raw) return fallback;
  try {
    const url = new URL(raw);
    const isLocal =
      url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1");
    if (url.protocol !== "https:" && !isLocal) return fallback;
    if (isLocal && vercelDomain) return fallback;
    return raw.replace(/\/+$/, "");
  } catch {
    return fallback;
  }
}
