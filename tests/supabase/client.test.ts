import { afterEach, describe, expect, it, vi } from "vitest";
import type { StrictWorkload } from "@/lib/schemas";
import {
  SupabaseError,
  createSupabaseClient,
  readSupabaseConfig,
} from "@/lib/supabase/client";
import { createDefaultDraft, validateDraft } from "@/lib/workload/form";

const REPORT_ID = "33333333-3333-4333-8333-333333333333";

function defaultWorkload(): StrictWorkload {
  const validation = validateDraft(createDefaultDraft());
  if (!validation.workload) throw new Error("default workload should validate");
  return validation.workload as StrictWorkload;
}

function captureFetch(handler: (url: string, init: RequestInit) => Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call = { url: String(input), init: init ?? {} };
    calls.push(call);
    return handler(call.url, call.init);
  }) as typeof fetch;
  return { calls, fetchImpl };
}

const CONFIG = {
  url: "https://project.supabase.co",
  serviceRoleKey: "service-role-secret",
};

afterEach(() => {
  vi.useRealTimers();
});

describe("Supabase config", () => {
  it("reads a complete config and strips a trailing slash", () => {
    expect(
      readSupabaseConfig({
        SUPABASE_URL: "https://project.supabase.co/",
        SUPABASE_SERVICE_ROLE_KEY: " key ",
      }),
    ).toEqual({
      url: "https://project.supabase.co",
      serviceRoleKey: "key",
    });
  });

  it("returns null when either value is missing or the URL is unsafe", () => {
    expect(readSupabaseConfig({})).toBeNull();
    expect(
      readSupabaseConfig({
        SUPABASE_URL: "https://project.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "",
      }),
    ).toBeNull();
    expect(
      readSupabaseConfig({
        SUPABASE_URL: "http://project.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "key",
      }),
    ).toBeNull();
    expect(
      readSupabaseConfig({
        SUPABASE_URL: "not a url",
        SUPABASE_SERVICE_ROLE_KEY: "key",
      }),
    ).toBeNull();
  });

  it("allows localhost HTTP for local Supabase development", () => {
    expect(
      readSupabaseConfig({
        SUPABASE_URL: "http://127.0.0.1:54321",
        SUPABASE_SERVICE_ROLE_KEY: "key",
      }),
    ).toMatchObject({ url: "http://127.0.0.1:54321" });
  });
});

describe("Supabase REST client", () => {
  it("inserts a report with service role auth and minimal response", async () => {
    const { calls, fetchImpl } = captureFetch(
      () => new Response(null, { status: 201 }),
    );
    const client = createSupabaseClient(CONFIG, { fetchImpl });
    const workload = defaultWorkload();

    await client.insertReport({ id: REPORT_ID, workload });

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://project.supabase.co/rest/v1/reports");
    expect(calls[0].init.method).toBe("POST");
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.apikey).toBe("service-role-secret");
    expect(headers.Authorization).toBe("Bearer service-role-secret");
    expect(headers.Prefer).toBe("return=minimal");
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      id: REPORT_ID,
      workload,
    });
  });

  it("inserts a lead using the snake_case schema and omits optional fields", async () => {
    const { calls, fetchImpl } = captureFetch(
      () => new Response(null, { status: 201 }),
    );
    const client = createSupabaseClient(CONFIG, { fetchImpl });
    const workload = defaultWorkload();

    await client.insertLead({
      kind: "price_drop",
      email: "user@example.com",
      workload,
      baselineMonthlyUsd: 900,
      optimizedMonthlyUsd: 177.27,
      monthlySavingsUsd: 722.73,
    });

    expect(calls[0].url).toBe("https://project.supabase.co/rest/v1/leads");
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      kind: "price_drop",
      email: "user@example.com",
      workload,
      baseline_monthly_usd: 900,
      optimized_monthly_usd: 177.27,
      monthly_savings_usd: 722.73,
    });

    await client.insertLead({
      kind: "meterline",
      email: "buyer@example.com",
      name: "Sam",
      company: "Acme",
      role: "Engineering lead",
      monthlyLlmSpendBand: "1000_9999",
      message: "Hello",
      reportId: REPORT_ID,
      workload,
      baselineMonthlyUsd: 2000,
      optimizedMonthlyUsd: 1000,
      monthlySavingsUsd: 1000,
    });
    expect(JSON.parse(String(calls[1].init.body))).toMatchObject({
      kind: "meterline",
      name: "Sam",
      company: "Acme",
      role: "Engineering lead",
      monthly_llm_spend_band: "1000_9999",
      message: "Hello",
      report_id: REPORT_ID,
    });
  });

  it("loads a report by id selecting only public columns", async () => {
    const workload = defaultWorkload();
    const { calls, fetchImpl } = captureFetch(() =>
      Response.json([
        { id: REPORT_ID, workload, created_at: "2026-12-22T10:00:00Z" },
      ]),
    );
    const client = createSupabaseClient(CONFIG, { fetchImpl });

    const row = await client.getReport(REPORT_ID);

    expect(calls[0].init.method).toBe("GET");
    expect(calls[0].url).toContain("https://project.supabase.co/rest/v1/reports?");
    const query = new URL(calls[0].url).searchParams;
    expect(query.get("id")).toBe(`eq.${REPORT_ID}`);
    expect(query.get("select")).toBe("id,workload,created_at");
    expect(query.get("limit")).toBe("1");
    expect(row).toEqual({
      id: REPORT_ID,
      workload,
      created_at: "2026-12-22T10:00:00Z",
    });
  });

  it("returns null for an empty result and rejects malformed rows or HTTP errors", async () => {
    const empty = createSupabaseClient(CONFIG, {
      fetchImpl: captureFetch(() => Response.json([])).fetchImpl,
    });
    await expect(empty.getReport(REPORT_ID)).resolves.toBeNull();

    const malformed = createSupabaseClient(CONFIG, {
      fetchImpl: captureFetch(() => Response.json([{ id: REPORT_ID }]))
        .fetchImpl,
    });
    await expect(malformed.getReport(REPORT_ID)).rejects.toMatchObject({
      reason: "malformed",
    });

    const failing = createSupabaseClient(CONFIG, {
      fetchImpl: captureFetch(
        () => new Response("secret detail", { status: 500 }),
      ).fetchImpl,
    });
    const error = await failing
      .insertReport({ id: REPORT_ID, workload: defaultWorkload() })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(SupabaseError);
    expect(String((error as Error).message)).not.toContain("service-role-secret");
    expect(String((error as Error).message)).not.toContain("secret detail");
  });

  it("maps an aborted request to a generic timeout error", async () => {
    const fetchImpl = ((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
      });
    }) as typeof fetch;
    const client = createSupabaseClient(CONFIG, {
      fetchImpl,
      timeoutMs: 25,
    });

    await expect(
      client.insertReport({ id: REPORT_ID, workload: defaultWorkload() }),
    ).rejects.toMatchObject({ reason: "timeout" });
  });
});
