import { afterAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FileArtifactStorage, MemoryArtifactStorage } from "./storage.ts";

const dir = await mkdtemp(join(tmpdir(), "mosaic-artifacts-"));
afterAll(() => rm(dir, { recursive: true, force: true }));

const bytes = new Uint8Array([1, 2, 3, 250]);

describe.each([
  ["memory", () => new MemoryArtifactStorage()],
  ["files", () => new FileArtifactStorage(dir)],
])("%s storage", (_name, make) => {
  test("what is put comes back, a missing key is null, delete is idempotent", async () => {
    const storage = make();
    await storage.put("u1/a1/1-abc", bytes, "application/octet-stream");
    expect(await storage.get("u1/a1/1-abc")).toEqual(bytes);
    expect(await storage.get("u1/a1/2-def")).toBeNull();
    await storage.delete("u1/a1/1-abc");
    await storage.delete("u1/a1/1-abc");
    expect(await storage.get("u1/a1/1-abc")).toBeNull();
  });
});

describe("file storage", () => {
  test("a key cannot leave the directory", async () => {
    const storage = new FileArtifactStorage(dir);
    await expect(storage.put("../escape", bytes, "text/plain")).rejects.toThrow("Bad storage key");
    await expect(storage.get("a/../../escape")).rejects.toThrow("Bad storage key");
  });
});
