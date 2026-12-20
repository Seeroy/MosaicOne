import { describe, expect, test } from "bun:test";
import { changedValues, namedPairs } from "./changes.ts";
import { linesOf } from "../../shared/text/lines.ts";

describe("the forms of extensions", () => {
  test("an emptied input keeps the key, forgetting is said explicitly", () => {
    expect(changedValues({ A: "new", B: "", C: null })).toEqual({ A: "new", C: null });
  });

  test("rows without a name are dropped", () => {
    expect(
      namedPairs([
        { id: 1, name: " Authorization ", value: "x" },
        { id: 2, name: "", value: "y" },
      ]),
    ).toEqual([{ name: "Authorization", value: "x" }]);
  });

  test("every line is one argument, spaces included", () => {
    expect(linesOf("--root\n  /data/my files \n\n")).toEqual(["--root", "/data/my files"]);
  });
});
