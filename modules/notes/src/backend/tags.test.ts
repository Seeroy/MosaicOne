import { expect, test } from "bun:test";
import { cleanTags } from "./tags.ts";

test("a tag is one whatever way it was typed", () => {
  expect(cleanTags(["#Дом", " дом ", "# ", "Идеи"])).toEqual(["дом", "идеи"]);
});
