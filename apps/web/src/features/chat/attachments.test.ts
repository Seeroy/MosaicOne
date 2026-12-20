import { describe, expect, test } from "bun:test";
import { fileProblem, formatSize, MAX_FILE_BYTES, MAX_FILES } from "./attachments.ts";

describe("fileProblem", () => {
  test("accepts an ordinary file", () => {
    expect(fileProblem({ size: 1024 }, 0)).toBeNull();
  });

  test("refuses an empty file, a huge one and a seventh file", () => {
    expect(fileProblem({ size: 0 }, 0)).toBe("empty");
    expect(fileProblem({ size: MAX_FILE_BYTES + 1 }, 0)).toBe("tooLarge");
    expect(fileProblem({ size: 10 }, MAX_FILES)).toBe("tooMany");
  });
});

describe("formatSize", () => {
  test("picks a readable unit", () => {
    expect(formatSize(512)).toBe("512 B");
    expect(formatSize(2048)).toBe("2 KB");
    expect(formatSize(5 * 1024 * 1024)).toBe("5.0 MB");
  });
});
