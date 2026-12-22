import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { createReportProxy } from "@/lib/reports/proxy";

const REPORT_ID = "11111111-1111-4111-8111-111111111111";

function request(path: string): NextRequest {
  return new NextRequest(new URL(path, "https://frugai.example"));
}

function rewrittenTo(response: Response): string | null {
  return response.headers.get("x-middleware-rewrite");
}

describe("report proxy", () => {
  it("rewrites malformed report ids to a 404 without loading storage", async () => {
    let called = false;
    const proxy = createReportProxy(async () => {
      called = true;
      return { status: "unavailable" };
    });

    const response = await proxy(request("/report/not-a-uuid"));
    const target = rewrittenTo(response);

    expect(response.status).toBe(404);
    expect(called).toBe(false);
    expect(target).not.toBeNull();
    expect(new URL(target as string).pathname).toBe("/_not-found");
  });

  it("rewrites missing reports to a 404", async () => {
    const proxy = createReportProxy(async () => ({ status: "not_found" }));

    const response = await proxy(request(`/report/${REPORT_ID}`));
    const target = rewrittenTo(response);

    expect(response.status).toBe(404);
    expect(new URL(target as string).pathname).toBe("/_not-found");
  });

  it("lets existing and unavailable reports reach the page", async () => {
    const ok = createReportProxy(async () => ({
      status: "ok",
      report: {
        id: REPORT_ID,
        workload: { lines: [] as never },
        createdAt: "2026-12-22T10:00:00Z",
      },
    }));
    const okResponse = await ok(request(`/report/${REPORT_ID}`));
    expect(okResponse.status).toBe(200);
    expect(rewrittenTo(okResponse)).toBeNull();
    expect(okResponse.headers.get("x-middleware-next")).toBe("1");

    const unavailable = createReportProxy(async () => ({
      status: "unavailable",
    }));
    const downResponse = await unavailable(request(`/report/${REPORT_ID}`));
    expect(downResponse.status).toBe(200);
    expect(rewrittenTo(downResponse)).toBeNull();
    expect(downResponse.headers.get("x-middleware-next")).toBe("1");
  });
});
