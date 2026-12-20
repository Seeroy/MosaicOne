import { describe, expect, test } from "bun:test";
import { uploadEach } from "./upload-each.ts";

const file = (name: string): File => new File(["x"], name);

describe("uploadEach", () => {
  test("keeps going after a failure and names every refused file", async () => {
    const order: string[] = [];
    const result = await uploadEach(
      [file("a"), file("big"), file("broken"), file("b")],
      async ({ name }) => {
        order.push(name);
        if (name === "broken") throw { code: "ARTIFACT_QUOTA_EXCEEDED" };
        return name;
      },
      ({ name }) => (name === "big" ? { code: "ARTIFACT_TOO_LARGE" } : null),
    );
    expect(order).toEqual(["a", "broken", "b"]);
    expect(result.sent).toEqual(["a", "b"]);
    expect(result.failed.map(({ name, problem }) => [name, problem.code])).toEqual([
      ["big", "ARTIFACT_TOO_LARGE"],
      ["broken", "ARTIFACT_QUOTA_EXCEEDED"],
    ]);
  });
});
