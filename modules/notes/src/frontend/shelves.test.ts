import { describe, expect, test } from "bun:test";
import { addressOf, shelfOf } from "./shelves.ts";

describe("the shelf of a screen of notes", () => {
  test("a path of the manifest names its shelf, with or without an open note", () => {
    expect(shelfOf("/")).toBe("all");
    expect(shelfOf("/:id")).toBe("all");
    expect(shelfOf("/pinned/:id")).toBe("pinned");
    expect(shelfOf("/tags")).toBe("tags");
    expect(shelfOf("/archive")).toBe("archived");
  });

  test("the address of a shelf leads back to it", () => {
    expect(addressOf("all")).toBe("/m/notes");
    expect(addressOf("archived")).toBe("/m/notes/archive");
  });
});
