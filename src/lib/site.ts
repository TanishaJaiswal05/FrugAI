export type Env = Record<string, string | undefined>;

/**
 * Public base URL used in emails and metadata. NEXT_PUBLIC_SITE_URL is
 * configured in .env.example; localhost is the safe development fallback.
 */
export function readSiteUrl(env: Env = process.env): string {
  const raw = env.NEXT_PUBLIC_SITE_URL?.trim();
  const fallback = "http://localhost:3000";
  if (!raw) return fallback;
  try {
    const url = new URL(raw);
    const isLocal =
      url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1");
    if (url.protocol !== "https:" && !isLocal) return fallback;
    return raw.replace(/\/+$/, "");
  } catch {
    return fallback;
  }
}
