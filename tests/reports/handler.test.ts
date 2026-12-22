import { describe, expect, it } from "vitest";
import { LIMITS } from "@/lib/guards/limits";
import { createReportHandler, type ReportDeps } from "@/lib/leads/handler";
import type { StrictWorkload } from "@/lib/schemas";
import type { SupabaseStore } from "@/lib/supabase/client";
import { createDefaultDraft, validateDraft } from "@/lib/workload/form";
import { FakeRedis } from "../helpers/fakeRedis";

const REPORT_ID = "22222222-2222-4222-8222-222222222222";

function defaultWorkload(): StrictWorkload {
  const validation = validateDraft(createDefaultDraft());
  if (!validation.workload) throw new Error("default workload should validate");
  return validation.workload as StrictWorkload;
}

class FakeStore implements SupabaseStore {
  reports: { id: string; workload: StrictWorkload }[] = [];
  failNext = false;

  async insertLead(): Promise<void> {}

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

function setup(overrides: Partial<ReportDeps> = {}) {
  const redis = new FakeRedis();
  const store = new FakeStore();
  const deps: ReportDeps = {
    redis,
    store,
    newId: () => REPORT_ID,
    ...overrides,
  };
  return { deps, redis, store };
}

function makeRequest(
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request("http://localhost/api/reports", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "203.0.113.9",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/reports", () => {
  it("stores only the validated workload under a UUID and returns its path", async () => {
    const { deps, store, redis } = setup();
    const response = await createReportHandler(deps)(
      makeRequest({ workload: defaultWorkload() }),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      ok: true,
      id: REPORT_ID,
      path: `/report/${REPORT_ID}`,
    });
    expect(store.reports).toEqual([
      { id: REPORT_ID, workload: defaultWorkload() },
    ]);
    expect(JSON.stringify(store.reports[0])).not.toContain("email");

    const keys = redis.calls
      .map((call) => call.keys[0])
      .filter((key) => key.startsWith("frugai:rl:report:"));
    expect(keys).toEqual(["frugai:rl:report:203.0.113.9"]);
  });

  it("rejects unknown models, extra keys and oversized bodies", async () => {
    const { deps, store } = setup();
    const handler = createReportHandler(deps);
    const workload = defaultWorkload();

    const badBodies: unknown[] = [
      {},
      { workload: { lines: [] } },
      { workload, email: "user@example.com" },
      {
        workload: {
          lines: [{ ...workload.lines[0], modelId: "not-a-model" }],
        },
      },
      {
        workload: {
          lines: [{ ...workload.lines[0], extra: true }],
        },
      },
    ];
    for (const body of badBodies) {
      const response = await handler(makeRequest(body));
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ ok: false });
    }
    expect(store.reports).toHaveLength(0);

    const big = JSON.stringify({
      workload,
      padding: "a".repeat(20_000),
    });
    expect(
      (await handler(makeRequest(big, { "content-length": "20000" }))).status,
    ).toBe(413);
    expect((await handler(makeRequest(big))).status).toBe(413);

    const badJson = await handler(makeRequest("{not json"));
    expect(badJson.status).toBe(400);
  });

  it("rate limits report creation per IP and fails closed without Redis or storage", async () => {
    const { deps, store } = setup();
    const handler = createReportHandler(deps);
    for (let index = 0; index < LIMITS.reportPerIpPerHour; index += 1) {
      const response = await handler(
        makeRequest({ workload: defaultWorkload() }),
      );
      expect(response.status).toBe(201);
    }
    expect(store.reports).toHaveLength(LIMITS.reportPerIpPerHour);
    const blocked = await handler(
      makeRequest({ workload: defaultWorkload() }),
    );
    expect(blocked.status).toBe(429);

    const down = setup();
    down.redis.failNext = true;
    expect(
      (
        await createReportHandler(down.deps)(
          makeRequest({ workload: defaultWorkload() }),
        )
      ).status,
    ).toBe(503);

    const noRedis = setup({ redis: null });
    expect(
      (
        await createReportHandler(noRedis.deps)(
          makeRequest({ workload: defaultWorkload() }),
        )
      ).status,
    ).toBe(503);

    const noStore = setup({ store: null });
    expect(
      (
        await createReportHandler(noStore.deps)(
          makeRequest({ workload: defaultWorkload() }),
        )
      ).status,
    ).toBe(503);

    const failing = setup();
    failing.store.failNext = true;
    const saveFail = await createReportHandler(failing.deps)(
      makeRequest({ workload: defaultWorkload() }),
    );
    expect(saveFail.status).toBe(503);
    expect(await saveFail.json()).toMatchObject({ ok: false });
  });

  it("refuses to store if the generated id is not a UUID", async () => {
    const { deps, store } = setup({ newId: () => "not-a-uuid" });
    const response = await createReportHandler(deps)(
      makeRequest({ workload: defaultWorkload() }),
    );
    expect(response.status).toBe(503);
    expect(store.reports).toHaveLength(0);
  });
});
