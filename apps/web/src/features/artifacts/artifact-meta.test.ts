import { describe, expect, test } from "bun:test";
import { archiveHref, downloadHref, formatBytes, previewOf } from "./artifact-meta.ts";

describe("artifact meta", () => {
  test("an svg goes to the sandbox, a raster image to <img>, a pdf to its viewer", () => {
    expect(previewOf({ kind: "image", mime: "image/svg+xml" })).toBe("svg");
    expect(previewOf({ kind: "image", mime: "image/png" })).toBe("image");
    expect(previewOf({ kind: "html", mime: "text/html" })).toBe("html");
    expect(previewOf({ kind: "pdf", mime: "application/pdf" })).toBe("pdf");
  });

  test("download links carry the version only when one is asked for", () => {
    expect(downloadHref("a1")).toBe("/api/artifacts/a1/download");
    expect(downloadHref("a1", 2)).toBe("/api/artifacts/a1/download?version=2");
    expect(archiveHref(["a", "b"])).toBe("/api/artifacts/archive?ids=a,b");
  });

  test("sizes read as a person would", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(10 * 1024 ** 3)).toBe("10 GB");
    expect(formatBytes(1536, "ru")).toBe("1,5 КБ");
    expect(formatBytes(250 * 1024 ** 2)).toBe("250 MB");
  });
});
