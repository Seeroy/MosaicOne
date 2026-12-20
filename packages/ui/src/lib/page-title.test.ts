import { expect, test } from "bun:test";
import { titleOf } from "./page-title.ts";

test("a title goes from what is open to the app, without repeats and with the missed count", () => {
  expect(titleOf(["Полка", undefined, "Заметки"])).toBe("Полка · Заметки · MosaicOne");
  expect(titleOf(["Расходы", "Настройки"], 2)).toBe("(2) Расходы · Настройки · MosaicOne");
  expect(titleOf(["Память", "Память"])).toBe("Память · MosaicOne");
  expect(titleOf([])).toBe("MosaicOne");
});
