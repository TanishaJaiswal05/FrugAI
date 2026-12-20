import { describe, expect, it } from "vitest";
import { createDefaultDraft, validateDraft } from "@/lib/workload/form";
import {
  DRAFT_STORAGE_KEY,
  DRAFT_STORAGE_VERSION,
  clearStoredDraft,
  loadStoredDraft,
  parseStoredDraft,
  saveStoredDraft,
  serializeDraft,
  type DraftStorage,
} from "@/lib/workload/storage";

class MemoryStorage implements DraftStorage {
  data = new Map<string, string>();
  failReads = false;
  failWrites = false;

  getItem(key: string): string | null {
    if (this.failReads) throw new Error("blocked");
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error("quota");
    this.data.set(key, value);
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }
}

describe("draft storage", () => {
  it("round-trips a valid draft through serialize/parse", () => {
    const draft = createDefaultDraft();
    const raw = serializeDraft(draft);
    expect(JSON.parse(raw)).toMatchObject({ version: DRAFT_STORAGE_VERSION });
    expect(parseStoredDraft(raw)).toEqual(draft);
  });

  it("returns null for corrupted, missing, outdated or structurally invalid data", () => {
    expect(parseStoredDraft(null)).toBeNull();
    expect(parseStoredDraft("")).toBeNull();
    expect(parseStoredDraft("{not json")).toBeNull();
    expect(parseStoredDraft("null")).toBeNull();
    expect(parseStoredDraft(JSON.stringify({ version: 2, draft: createDefaultDraft() }))).toBeNull();
    expect(parseStoredDraft(JSON.stringify({ draft: createDefaultDraft() }))).toBeNull();

    const noLines = { ...createDefaultDraft(), lines: [] };
    expect(parseStoredDraft(JSON.stringify({ version: 1, draft: noLines }))).toBeNull();

    const tooMany = {
      lines: Array.from({ length: 11 }, (_, i) => ({
        ...createDefaultDraft().lines[0],
        id: `line-${i + 1}`,
      })),
    };
    expect(parseStoredDraft(JSON.stringify({ version: 1, draft: tooMany }))).toBeNull();

    const draft = createDefaultDraft();
    const missingField: Record<string, unknown> = { ...draft.lines[0] };
    delete missingField.modelId;
    expect(
      parseStoredDraft(
        JSON.stringify({ version: 1, draft: { lines: [missingField] } }),
      ),
    ).toBeNull();
  });

  it("treats stale model ids, stale provider pairings and duplicate ids as outdated", () => {
    const base = createDefaultDraft();
    const unknownModel = {
      lines: [{ ...base.lines[0], modelId: "retired-model-2025" }],
    };
    expect(parseStoredDraft(JSON.stringify({ version: 1, draft: unknownModel }))).toBeNull();

    const wrongProvider = {
      lines: [{ ...base.lines[0], provider: "google" }],
    };
    expect(parseStoredDraft(JSON.stringify({ version: 1, draft: wrongProvider }))).toBeNull();

    const duplicate = { lines: [base.lines[0], base.lines[0]] };
    expect(parseStoredDraft(JSON.stringify({ version: 1, draft: duplicate }))).toBeNull();
  });

  it("restores an in-progress draft with blank inputs so inline validation can explain it", () => {
    const draft = {
      lines: [{ ...createDefaultDraft().lines[0], requestsPerMonth: "", label: "" }],
    };
    const raw = JSON.stringify({ version: 1, draft });
    const parsed = parseStoredDraft(raw);
    expect(parsed).not.toBeNull();
    const validation = validateDraft(parsed!);
    expect(validation.ok).toBe(false);
    expect(validation.errors["line-1"]?.requestsPerMonth).toBe("Enter monthly requests.");
    expect(validation.errors["line-1"]?.label).toBe("Give this line a short name.");
  });
});

describe("storage access safety", () => {
  it("does not touch browser globals during SSR / Node", () => {
    expect(loadStoredDraft()).toBeNull();
    expect(saveStoredDraft(createDefaultDraft())).toBe(false);
    expect(() => clearStoredDraft()).not.toThrow();
  });

  it("saves, loads and clears through the injected storage", () => {
    const storage = new MemoryStorage();
    const draft = createDefaultDraft();
    expect(loadStoredDraft(storage)).toBeNull();
    expect(saveStoredDraft(draft, storage)).toBe(true);
    expect(storage.data.has(DRAFT_STORAGE_KEY)).toBe(true);
    expect(loadStoredDraft(storage)).toEqual(draft);
    clearStoredDraft(storage);
    expect(loadStoredDraft(storage)).toBeNull();
  });

  it("falls back quietly when the browser blocks reads or writes", () => {
    const storage = new MemoryStorage();
    storage.failWrites = true;
    expect(saveStoredDraft(createDefaultDraft(), storage)).toBe(false);

    storage.failWrites = false;
    saveStoredDraft(createDefaultDraft(), storage);
    storage.failReads = true;
    expect(loadStoredDraft(storage)).toBeNull();
    expect(() => clearStoredDraft(storage)).not.toThrow();
  });
});
