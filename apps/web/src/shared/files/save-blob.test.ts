import { expect, test } from "bun:test";
import { attachmentName } from "./save-blob.ts";

test("the name of a download keeps its Cyrillic, a broken header gives none", () => {
  const header = `attachment; filename*=UTF-8''${encodeURIComponent("Отчёт.docx")}`;
  expect(attachmentName(header)).toBe("Отчёт.docx");
  expect(attachmentName("attachment")).toBeNull();
  expect(attachmentName("attachment; filename*=UTF-8''%")).toBeNull();
  expect(attachmentName(null)).toBeNull();
});
