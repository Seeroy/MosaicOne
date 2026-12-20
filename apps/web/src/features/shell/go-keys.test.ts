import { expect, test } from "bun:test";
import { goTargetOf } from "./go-keys.ts";

test("the second key of a G sequence names a screen", () => {
  expect(goTargetOf("KeyH")).toBe("/");
  expect(goTargetOf("KeyC")).toBe("/chat");
  expect(goTargetOf("KeyL")).toBe("/calendar");
  expect(goTargetOf("KeyT")).toBe("/calendar?view=day");
  expect(goTargetOf("KeyQ")).toBeNull();
});
