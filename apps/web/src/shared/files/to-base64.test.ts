import { describe, expect, test } from "bun:test";
import { toBase64 } from "./to-base64.ts";

describe("toBase64", () => {
  test("matches Buffer for a file larger than one chunk", async () => {
    const bytes = Uint8Array.from({ length: 100_000 }, (_, index) => index % 251);
    expect(await toBase64(new Blob([bytes]))).toBe(Buffer.from(bytes).toString("base64"));
  });
});
