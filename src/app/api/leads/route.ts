import { createResendClient, readResendConfig } from "@/lib/email/resend";
import { createUpstashRedis, readUpstashConfig } from "@/lib/guards/redis";
import { createLeadHandler } from "@/lib/leads/handler";
import { readSiteUrl } from "@/lib/site";
import { createSupabaseClient, readSupabaseConfig } from "@/lib/supabase/client";

/**
 * POST /api/leads  { kind, email, name?, company?, message?, workload, reportId? }
 *
 * Stores a Meterline or price-drop lead in Supabase, then sends a Resend
 * confirmation email if configured. Never trusts client-supplied savings:
 * they are recomputed from the validated workload with the deterministic
 * engine. Fails closed if Redis (rate limit) or Supabase is not configured.
 *
 * Dependencies are resolved per request so env changes take effect without a
 * rebuild and the handler stays injectable in tests. No `runtime` export:
 * Cache Components rejects it and the default runtime is already Node.js.
 */
export async function POST(request: Request) {
  const redisConfig = readUpstashConfig();
  const supabaseConfig = readSupabaseConfig();
  const resendConfig = readResendConfig();

  const handler = createLeadHandler({
    redis: redisConfig ? createUpstashRedis(redisConfig) : null,
    store: supabaseConfig ? createSupabaseClient(supabaseConfig) : null,
    email: resendConfig ? createResendClient(resendConfig) : null,
    siteUrl: readSiteUrl(),
  });
  return handler(request);
}
