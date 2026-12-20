import { describe, expect, test } from "bun:test";
import { parseCsv } from "./csv.ts";

describe("parseCsv", () => {
  test("plain rows", () => {
    expect(parseCsv("a,b\n1,2\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  test("quotes keep commas, line breaks and doubled quotes inside a cell", () => {
    expect(parseCsv('name,note\n"Acme, Inc","say ""hi""\nthere"')).toEqual([
      ["name", "note"],
      ["Acme, Inc", 'say "hi"\nthere'],
    ]);
  });

  test("windows line ends and blank lines are not part of the data", () => {
    expect(parseCsv("a,b\r\n\r\n1,2\r\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  test("semicolons are the delimiter when the header has no commas", () => {
    expect(parseCsv("a;b\n1;2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});
