import { describe, expect, test } from "bun:test";
import { carriesFiles, type DroppedItem, readDrop } from "./file-drag.ts";

const file = (name: string): File => new File(["x"], name);

const item = (value: File, folder = false): DroppedItem => ({
  kind: "file",
  getAsFile: () => value,
  webkitGetAsEntry: () => ({ isDirectory: folder }),
});

describe("carriesFiles", () => {
  test("tells files from text and links", () => {
    expect(carriesFiles(["Files"])).toBe(true);
    expect(carriesFiles(["text/plain", "text/uri-list"])).toBe(false);
    expect(carriesFiles(undefined)).toBe(false);
  });
});

describe("readDrop", () => {
  test("takes several files and counts folders apart", () => {
    const a = file("a.txt");
    const b = file("b.txt");
    const dropped = readDrop({ items: [item(a), item(file("photos"), true), item(b)], files: [] });
    expect(dropped).toEqual({ files: [a, b], folders: 1 });
  });

  test("skips dragged text", () => {
    const a = file("a.txt");
    const text: DroppedItem = { kind: "string", getAsFile: () => null };
    expect(readDrop({ items: [text, item(a)], files: [] }).files).toEqual([a]);
  });

  test("falls back to the file list", () => {
    const a = file("a.txt");
    expect(readDrop({ items: [], files: [a] })).toEqual({ files: [a], folders: 0 });
  });
});
