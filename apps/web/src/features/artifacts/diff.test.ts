import { describe, expect, test } from "bun:test";
import { diffLines } from "./diff.ts";

const shape = (before: string, after: string): string[] =>
  diffLines(before, after).map((row) =>
    row.type === "same" ? `= ${row.left}` : row.type === "del" ? `- ${row.left}` : `+ ${row.right}`,
  );

describe("diffLines", () => {
  test("equal texts are all the same", () => {
    expect(shape("a\nb", "a\nb")).toEqual(["= a", "= b"]);
  });

  test("an edited line is one removal and one addition, its neighbours stay", () => {
    expect(shape("milk\nbread\neggs", "milk\nrye bread\neggs")).toEqual([
      "= milk",
      "- bread",
      "+ rye bread",
      "= eggs",
    ]);
  });

  test("inserted and deleted lines are found without shifting the rest", () => {
    expect(shape("a\nc", "a\nb\nc")).toEqual(["= a", "+ b", "= c"]);
    expect(shape("a\nb\nc", "a\nc")).toEqual(["= a", "- b", "= c"]);
  });

  test("an empty side is all additions or all removals", () => {
    expect(shape("", "x\ny")).toEqual(["+ x", "+ y"]);
    expect(shape("x", "")).toEqual(["- x"]);
    expect(shape("", "")).toEqual([]);
  });

  test("a huge pair does not build the table: it is a plain replace", () => {
    const big = Array.from({ length: 2500 }, (_, index) => `line ${index}`).join("\n");
    const other = Array.from({ length: 2500 }, (_, index) => `other ${index}`).join("\n");
    const rows = diffLines(big, other);
    expect(rows).toHaveLength(5000);
    expect(rows.every((row) => row.type !== "same")).toBe(true);
  });
});
