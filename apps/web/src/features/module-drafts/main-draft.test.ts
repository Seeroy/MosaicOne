import { describe, expect, test } from "bun:test";
import { mainDraftOf } from "./main-draft.ts";

const draft = (id: string, change: Partial<Record<string, boolean>> = {}) => ({
  id,
  destructive: false,
  available: true,
  interrupted: false,
  ...change,
});

describe("what the main button of the Mini App saves", () => {
  test("the first draft a single tap may save", () => {
    const drafts = [
      draft("delete", { destructive: true }),
      draft("stopped", { available: false }),
      draft("stuck", { interrupted: true }),
      draft("note"),
      draft("other"),
    ];
    expect(mainDraftOf(drafts)?.id).toBe("note");
  });

  test("nothing when every card needs its own button", () => {
    expect(mainDraftOf([draft("delete", { destructive: true })])).toBeNull();
    expect(mainDraftOf([])).toBeNull();
  });
});
