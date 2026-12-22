import { isIP } from "node:net";

/**
 * Shared request helpers for API routes. Server-only.
 */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Read the request body while enforcing the byte cap. A declared
 * content-length is only a fast path: chunked or lying requests are capped by
 * the bytes actually read. Returns null when the body exceeds maxBytes.
 */
export async function readBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // The body is already unusable; the 413 response is what matters.
        }
        return null;
      }
      chunks.push(value);
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Already released or cancelled.
    }
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function normalizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value || value.length > 64) return null;

  // IPv4, optionally with a port: 203.0.113.5:51234
  const ipv4 = /^(\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?$/.exec(value);
  if (ipv4) return isIP(ipv4[1]) === 4 ? ipv4[1] : null;

  // Bracketed IPv6, optionally with a port: [2001:db8::1]:443
  const bracketed = /^\[([0-9a-f:]+)\](?::\d+)?$/i.exec(value);
  if (bracketed) {
    return isIP(bracketed[1]) === 6 ? bracketed[1].toLowerCase() : null;
  }

  const bare = value.replace(/^::ffff:/i, "");
  return isIP(bare) ? bare.toLowerCase() : null;
}

function firstForwardedIp(header: string | null): string | null {
  if (!header) return null;
  const first = header.split(",")[0]?.trim();
  return normalizeIp(first);
}

/**
 * Resolve the client IP for rate limiting.
 *
 * On Vercel, `x-vercel-forwarded-for` is set by the platform and survives a
 * proxy in front of Vercel; `x-forwarded-for` is overwritten by Vercel unless
 * the Enterprise trusted-proxy feature is enabled. Prefer
 * `x-vercel-forwarded-for`, then fall back to the first `x-forwarded-for`
 * entry and `x-real-ip`. If none is usable, all such requests share the
 * "unknown" bucket, which is stricter, not looser. Never use this value for
 * authorization.
 */
export function getClientIp(request: Request): string {
  return (
    firstForwardedIp(request.headers.get("x-vercel-forwarded-for")) ??
    firstForwardedIp(request.headers.get("x-forwarded-for")) ??
    normalizeIp(request.headers.get("x-real-ip")) ??
    "unknown"
  );
}

/**
 * Fast-path content-length check plus a streamed byte cap. Returns a
 * discriminated result so callers can return a consistent 413 response.
 */
export async function readJsonBody(
  request: Request,
  maxBytes: number,
): Promise<
  | { ok: true; payload: unknown }
  | { ok: false; reason: "too_large" }
  | { ok: false; reason: "invalid_json" }
> {
  const declaredHeader = request.headers.get("content-length");
  if (declaredHeader !== null) {
    const declaredLength = Number(declaredHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return { ok: false, reason: "too_large" };
    }
  }

  let rawBody: string | null;
  try {
    rawBody = await readBodyWithLimit(request, maxBytes);
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
  if (rawBody === null) return { ok: false, reason: "too_large" };

  try {
    return { ok: true, payload: JSON.parse(rawBody) };
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
}
