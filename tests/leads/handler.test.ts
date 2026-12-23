import { describe, expect, it } from "vitest";
import type { EmailClient, EmailMessage } from "@/lib/email/resend";
import { LIMITS } from "@/lib/guards/limits";
import { createLeadHandler, type LeadDeps } from "@/lib/leads/handler";
import type {
  LeadInsert,
  SupabaseStore,
} from "@/lib/supabase/client";
import type { StrictWorkload } from "@/lib/schemas";
import { buildWorkloadReport } from "@/lib/workload/report";
import { createDefaultDraft, validateDraft } from "@/lib/workload/form";
import { FakeRedis } from "../helpers/fakeRedis";

function defaultWorkload(): StrictWorkload {
  const validation = validateDraft(createDefaultDraft());
  if (!validation.workload) throw new Error("default workload should validate");
  return validation.workload as StrictWorkload;
}

class FakeStore implements SupabaseStore {
  leads: LeadInsert[] = [];
  reports: { id: string; workload: StrictWorkload }[] = [];
  failNext = false;

  async insertLead(lead: LeadInsert): Promise<void> {
    if (this.failNext) {
      this.failNext = false;
      throw new Error("store unavailable");
    }
    this.leads.push(lead);
  }

  async insertReport(report: {
    id: string;
    workload: StrictWorkload;
  }): Promise<void> {
    if (this.failNext) {
      this.failNext = false;
      throw new Error("store unavailable");
    }
    this.reports.push(report);
  }

  async getReport() {
    return null;
  }
}

class FakeEmail implements EmailClient {
  messages: EmailMessage[] = [];
  failNext = false;

  async send(message: EmailMessage) {
    if (this.failNext) {
      this.failNext = false;
      throw new Error("email unavailable");
    }
    this.messages.push(message);
    return { id: `email-${this.messages.length}` };
  }
}

function setup(overrides: Partial<LeadDeps> = {}) {
  const redis = new FakeRedis();
  const store = new FakeStore();
  const email = new FakeEmail();
  const deps: LeadDeps = {
    redis,
    store,
    email,
    siteUrl: "https://frugai.example",
    ...overrides,
  };
  return { deps, redis, store, email };
}

function makeRequest(
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request("http://localhost/api/leads", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "203.0.113.9",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const REPORT_ID = "11111111-1111-4111-8111-111111111111";

describe("POST /api/leads", () => {
  it("stores a price-drop lead with engine-computed savings and sends a confirmation email", async () => {
    const { deps, store, email, redis } = setup();
    const response = await createLeadHandler(deps)(
      makeRequest({
        kind: "price_drop",
        email: "  user@example.com ",
        workload: defaultWorkload(),
      }),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true, emailSent: true });

    const expected = buildWorkloadReport(defaultWorkload()).optimization;
    expect(store.leads).toHaveLength(1);
    expect(store.leads[0]).toMatchObject({
      kind: "price_drop",
      email: "user@example.com",
      workload: defaultWorkload(),
      baselineMonthlyUsd: expected.baselineMonthlyUsd,
      optimizedMonthlyUsd: expected.optimizedMonthlyUsd,
      monthlySavingsUsd: expected.totalSavingsUsd,
    });

    expect(email.messages).toHaveLength(1);
    expect(email.messages[0].to).toBe("user@example.com");
    expect(email.messages[0].subject).toContain("Price-drop check");
    expect(email.messages[0].text).toContain("$900.00");
    expect(email.messages[0].html).toContain("https://frugai.example/");

    const rateKeys = redis.calls
      .map((call) => call.keys[0])
      .filter((key) => key.startsWith("frugai:rl:lead:"));
    expect(rateKeys).toEqual(["frugai:rl:lead:203.0.113.9"]);
  });

  it("stores a Meterline lead and escapes HTML in the email", async () => {
    const { deps, store, email } = setup();
    const response = await createLeadHandler(deps)(
      makeRequest({
        kind: "meterline",
        email: "buyer@example.com",
        name: "<script>alert(1)</script>",
        company: "Acme & Co",
        role: "  Head of Platform  ",
        monthlyLlmSpendBand: "1000_9999",
        message: "Need <b>terms</b>",
        reportId: REPORT_ID,
        workload: defaultWorkload(),
      }),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true, emailSent: true });
    expect(store.leads[0]).toMatchObject({
      kind: "meterline",
      name: "<script>alert(1)</script>",
      company: "Acme & Co",
      role: "Head of Platform",
      monthlyLlmSpendBand: "1000_9999",
      message: "Need <b>terms</b>",
      reportId: REPORT_ID,
    });
    expect(email.messages[0].to).toBe("buyer@example.com");
    expect(email.messages[0].subject).toContain("Meterline");
    expect(email.messages[0].html).not.toContain("<script>");
    expect(email.messages[0].html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(email.messages[0].html).toContain("Acme &amp; Co");
    expect(email.messages[0].text).toContain(
      `https://frugai.example/report/${REPORT_ID}`,
    );
  });

  it("keeps the saved lead and reports emailSent false when Resend fails", async () => {
    const { deps, store, email } = setup();
    email.failNext = true;

    const response = await createLeadHandler(deps)(
      makeRequest({
        kind: "price_drop",
        email: "user@example.com",
        workload: defaultWorkload(),
      }),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true, emailSent: false });
    expect(store.leads).toHaveLength(1);
  });

  it("does not send email when Resend is not configured", async () => {
    const { deps, store, email } = setup({ email: null });

    const response = await createLeadHandler(deps)(
      makeRequest({
        kind: "price_drop",
        email: "user@example.com",
        workload: defaultWorkload(),
      }),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true, emailSent: false });
    expect(store.leads).toHaveLength(1);
    expect(email.messages).toHaveLength(0);
  });

  it("fails closed without emailing when Supabase is missing or errors", async () => {
    const missing = setup({ store: null });
    const first = await createLeadHandler(missing.deps)(
      makeRequest({
        kind: "price_drop",
        email: "user@example.com",
        workload: defaultWorkload(),
      }),
    );
    expect(first.status).toBe(503);
    expect(await first.json()).toMatchObject({ ok: false });
    expect(missing.email.messages).toHaveLength(0);

    const failing = setup();
    failing.store.failNext = true;
    const second = await createLeadHandler(failing.deps)(
      makeRequest({
        kind: "price_drop",
        email: "user@example.com",
        workload: defaultWorkload(),
      }),
    );
    expect(second.status).toBe(503);
    expect(await second.json()).toMatchObject({ ok: false });
    expect(failing.email.messages).toHaveLength(0);
  });

  it("rate limits per IP after the allowance and fails closed when Redis is down", async () => {
    const { deps, store } = setup();
    const handler = createLeadHandler(deps);
    for (let index = 0; index < LIMITS.leadPerIpPerHour; index += 1) {
      const response = await handler(
        makeRequest({
          kind: "price_drop",
          email: `user${index}@example.com`,
          workload: defaultWorkload(),
        }),
      );
      expect(response.status).toBe(201);
    }
    const blocked = await handler(
      makeRequest({
        kind: "price_drop",
        email: "blocked@example.com",
        workload: defaultWorkload(),
      }),
    );
    expect(blocked.status).toBe(429);
    expect(store.leads).toHaveLength(LIMITS.leadPerIpPerHour);

    const otherIp = await handler(
      makeRequest(
        {
          kind: "price_drop",
          email: "other@example.com",
          workload: defaultWorkload(),
        },
        { "x-forwarded-for": "198.51.100.4" },
      ),
    );
    expect(otherIp.status).toBe(201);

    const down = setup();
    down.redis.failNext = true;
    const redisDown = await createLeadHandler(down.deps)(
      makeRequest({
        kind: "price_drop",
        email: "user@example.com",
        workload: defaultWorkload(),
      }),
    );
    expect(redisDown.status).toBe(503);
    expect(down.store.leads).toHaveLength(0);
    expect(down.email.messages).toHaveLength(0);

    const noRedis = setup({ redis: null });
    const missingRedis = await createLeadHandler(noRedis.deps)(
      makeRequest({
        kind: "price_drop",
        email: "user@example.com",
        workload: defaultWorkload(),
      }),
    );
    expect(missingRedis.status).toBe(503);
  });

  it("rejects invalid, unknown or extra fields and never trusts client savings", async () => {
    const workload = defaultWorkload();

    const badBodies: unknown[] = [
      {},
      { kind: "other", email: "user@example.com", workload },
      { kind: "price_drop", email: "not-an-email", workload },
      { kind: "price_drop", email: "user@example.com" },
      { kind: "price_drop", email: "user@example.com", workload: { lines: [] } },
      {
        kind: "price_drop",
        email: "user@example.com",
        workload,
        monthlySavingsUsd: 999_999,
      },
      {
        kind: "price_drop",
        email: "user@example.com",
        workload: {
          lines: [{ ...workload.lines[0], modelId: "made-up-model" }],
        },
      },
      {
        kind: "price_drop",
        email: "user@example.com",
        workload: {
          lines: [workload.lines[0], { ...workload.lines[0] }],
        },
      },
      {
        kind: "price_drop",
        email: "user@example.com",
        reportId: "not-a-uuid",
        workload,
      },
      {
        kind: "meterline",
        email: "user@example.com",
        role: "a".repeat(101),
        workload,
      },
      {
        kind: "meterline",
        email: "user@example.com",
        monthlyLlmSpendBand: "a_lot",
        workload,
      },
    ];

    for (const body of badBodies) {
      const { deps, store, email } = setup();
      const response = await createLeadHandler(deps)(makeRequest(body));
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ ok: false });
      expect(store.leads).toHaveLength(0);
      expect(email.messages).toHaveLength(0);
    }
  });

  it("enforces the 16 KiB body cap and rejects malformed JSON", async () => {
    const { deps } = setup();
    const handler = createLeadHandler(deps);
    const big = JSON.stringify({
      kind: "price_drop",
      email: "user@example.com",
      message: "a".repeat(20_000),
      workload: defaultWorkload(),
    });

    const byHeader = await handler(
      makeRequest(big, { "content-length": "20000" }),
    );
    expect(byHeader.status).toBe(413);

    const streamed = await handler(makeRequest(big));
    expect(streamed.status).toBe(413);

    const badJson = await handler(makeRequest("{not json"));
    expect(badJson.status).toBe(400);
  });

  it("uses the platform-trusted x-vercel-forwarded-for for the rate-limit bucket", async () => {
    const { deps, redis } = setup();
    await createLeadHandler(deps)(
      makeRequest(
        {
          kind: "price_drop",
          email: "user@example.com",
          workload: defaultWorkload(),
        },
        {
          "x-vercel-forwarded-for": "198.51.100.7",
          "x-forwarded-for": "203.0.113.5",
        },
      ),
    );
    const keys = redis.calls
      .map((call) => call.keys[0])
      .filter((key) => key.startsWith("frugai:rl:lead:"));
    expect(keys).toEqual(["frugai:rl:lead:198.51.100.7"]);
  });
});
