import { describe, expect, it } from "vitest";
import {
  loadPublicReport,
  toPublicReport,
} from "@/lib/reports/public";
import type { StrictWorkload } from "@/lib/schemas";
import type { ReportRow, SupabaseStore } from "@/lib/supabase/client";
import { createDefaultDraft, validateDraft } from "@/lib/workload/form";

const REPORT_ID = "55555555-5555-4555-8555-555555555555";

function defaultWorkload(): StrictWorkload {
  const validation = validateDraft(createDefaultDraft());
  if (!validation.workload) throw new Error("default workload should validate");
  return validation.workload as StrictWorkload;
}

function rowWithExtras(): ReportRow {
  return {
    id: REPORT_ID,
    workload: defaultWorkload(),
    created_at: "2026-12-22T10:00:00Z",
    email: "private@example.com",
    company: "Secret Corp",
    name: "Private Person",
  };
}

function storeWith(
  getReport: SupabaseStore["getReport"],
): SupabaseStore {
  return {
    async insertLead() {},
    async insertReport() {},
    getReport,
  };
}

describe("public report projection", () => {
  it("keeps only id, workload and created_at even if a row has contact fields", () => {
    const report = toPublicReport(rowWithExtras());
    expect(report).toEqual({
      id: REPORT_ID,
      workload: { lines: defaultWorkload().lines },
      createdAt: "2026-12-22T10:00:00Z",
    });
    expect(JSON.stringify(report)).not.toContain("private@example.com");
    expect(JSON.stringify(report)).not.toContain("Secret Corp");
    expect(JSON.stringify(report)).not.toContain("Private Person");
  });

  it("rejects invalid ids, unknown models and extra workload keys", () => {
    expect(
      toPublicReport({ ...rowWithExtras(), id: "not-a-uuid" }),
    ).toBeNull();
    expect(
      toPublicReport({
        ...rowWithExtras(),
        workload: {
          lines: [{ ...defaultWorkload().lines[0], modelId: "nope" }],
        },
      }),
    ).toBeNull();
    expect(
      toPublicReport({
        ...rowWithExtras(),
        workload: {
          lines: [{ ...defaultWorkload().lines[0], extra: "nope" }],
        },
      }),
    ).toBeNull();
  });
});

describe("loadPublicReport", () => {
  it("returns not_found for invalid ids without touching storage", async () => {
    let called = false;
    const result = await loadPublicReport("bad-id", {
      store: storeWith(async () => {
        called = true;
        return rowWithExtras();
      }),
    });
    expect(result).toEqual({ status: "not_found" });
    expect(called).toBe(false);
  });

  it("returns unavailable when storage is not configured", async () => {
    expect(await loadPublicReport(REPORT_ID, { store: null })).toEqual({
      status: "unavailable",
    });
  });

  it("returns not_found when no row exists and unavailable on storage errors", async () => {
    expect(
      await loadPublicReport(REPORT_ID, {
        store: storeWith(async () => null),
      }),
    ).toEqual({ status: "not_found" });

    expect(
      await loadPublicReport(REPORT_ID, {
        store: storeWith(async () => {
          throw new Error("db down");
        }),
      }),
    ).toEqual({ status: "unavailable" });
  });

  it("returns a public report without contact fields and rejects malformed rows", async () => {
    const result = await loadPublicReport(REPORT_ID, {
      store: storeWith(async () => rowWithExtras()),
    });
    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(Object.keys(result.report).sort()).toEqual([
        "createdAt",
        "id",
        "workload",
      ]);
      expect(JSON.stringify(result.report)).not.toContain("private@example.com");
    }

    expect(
      await loadPublicReport(REPORT_ID, {
        store: storeWith(
          async () =>
            ({ id: REPORT_ID, workload: { lines: [] }, created_at: "x" }) as
              ReportRow,
        ),
      }),
    ).toEqual({ status: "unavailable" });
  });
});
