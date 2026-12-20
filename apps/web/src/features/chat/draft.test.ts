import { describe, expect, test } from "bun:test";
import { type DraftStorage, forgetDrafts, readDraft, writeDraft } from "./draft.ts";

function memory(): DraftStorage & { size(): number } {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
    size: () => items.size,
  };
}

describe("input drafts", () => {
  test("are kept per conversation and removed once the field is empty", () => {
    const storage = memory();
    writeDraft(storage, "a", "half a thought");
    writeDraft(storage, "b", "another");
    expect(readDraft(storage, "a")).toBe("half a thought");
    expect(readDraft(storage, "b")).toBe("another");
    writeDraft(storage, "a", "   ");
    expect(readDraft(storage, "a")).toBe("");
    expect(storage.size()).toBe(1);
  });

  test("a storage that refuses does not break typing", () => {
    const broken: DraftStorage = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(() => writeDraft(broken, "a", "text")).not.toThrow();
    expect(readDraft(broken, "a")).toBe("");
  });
});

describe("forgetDrafts", () => {
  test("removes the drafts and leaves the rest of the storage", () => {
    const kept = new Map([
      ["mosaic.draft.a", "one"],
      ["theme", "dark"],
      ["mosaic.draft.b", "two"],
    ]);
    forgetDrafts({
      get length() {
        return kept.size;
      },
      key: (index) => [...kept.keys()][index] ?? null,
      removeItem: (key) => void kept.delete(key),
    });
    expect([...kept.keys()]).toEqual(["theme"]);
  });
});
