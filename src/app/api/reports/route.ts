import { createUpstashRedis, readUpstashConfig } from "@/lib/guards/redis";
import { createReportHandler } from "@/lib/leads/handler";
import { createSupabaseClient, readSupabaseConfig } from "@/lib/supabase/client";

/**
 * POST /api/reports  { workload }
 *
 * Saves a public snapshot of a validated workload under an unguessable UUID
 * and returns { ok: true, id, path: "/report/<id>" }. Only the workload is
 * stored; no email, name or company is ever sent here. Fails closed when
 * Redis or Supabase is missing.
 */
export async function POST(request: Request) {
  const redisConfig = readUpstashConfig();
  const supabaseConfig = readSupabaseConfig();

  const handler = createReportHandler({
    redis: redisConfig ? createUpstashRedis(redisConfig) : null,
    store: supabaseConfig ? createSupabaseClient(supabaseConfig) : null,
  });
  return handler(request);
}
