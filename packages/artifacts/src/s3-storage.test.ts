import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { startTestS3, type TestS3 } from "@mosaic/sdk/testing";
import { type S3Config, S3ArtifactStorage } from "./s3-storage.ts";

let store: TestS3;
let config: S3Config;
let storage: S3ArtifactStorage;

beforeAll(async () => {
  store = await startTestS3();
  config = {
    endpoint: store.endpoint,
    accessKey: store.accessKey,
    secretKey: store.secretKey,
    bucket: store.bucket("mosaic-artifacts"),
  };
  storage = new S3ArtifactStorage(config);
}, 120_000);

afterAll(async () => {
  await store?.stop();
});

const bytes = new Uint8Array([0, 1, 2, 3, 255]);

describe("S3 storage", () => {
  test("the bucket is created when missing, bytes round-trip and delete is idempotent", async () => {
    expect(await storage.get("u1/a1/missing")).toBeNull();
    await storage.put("u1/a1/1-abc", bytes, "application/octet-stream");
    expect(await storage.get("u1/a1/1-abc")).toEqual(bytes);
    await storage.delete("u1/a1/1-abc");
    await storage.delete("u1/a1/1-abc");
    expect(await storage.get("u1/a1/1-abc")).toBeNull();
  });

  test("an empty object is an object", async () => {
    await storage.put("u1/a1/empty", new Uint8Array(), "text/plain");
    expect(await storage.get("u1/a1/empty")).toEqual(new Uint8Array());
    await storage.delete("u1/a1/empty");
  });

  test("a bucket outside the default region is created too", async () => {
    const regional = new S3ArtifactStorage({
      ...config,
      bucket: store.bucket("regional"),
      region: "eu-west-1",
    });
    await regional.verify();
    expect(await regional.get("u1/a1/missing")).toBeNull();
  });

  test("wrong keys are a refusal and the message carries none of them", async () => {
    const wrong = new S3ArtifactStorage({ ...config, secretKey: "not-the-secret" });
    // both are caught as they start: a refusal nobody awaits yet would fail the test on its own
    const refused = [wrong.verify(), wrong.get("u1/a1/1-abc")].map((attempt) =>
      attempt.catch((caught: unknown) => caught),
    );
    for (const error of await Promise.all(refused)) {
      expect(error).toMatchObject({ code: "ARTIFACT_STORAGE_REJECTED" });
      expect(JSON.stringify(error)).not.toContain("not-the-secret");
    }
    const noBucket = new S3ArtifactStorage({
      ...config,
      bucket: store.bucket("other"),
      accessKey: "nobody",
    });
    await expect(noBucket.put("k", bytes, "text/plain")).rejects.toMatchObject({
      code: "ARTIFACT_STORAGE_REJECTED",
    });
  });

  test("a store that is not there is unavailable", async () => {
    const dead = new S3ArtifactStorage({ ...config, endpoint: "http://127.0.0.1:1" });
    await expect(dead.verify()).rejects.toMatchObject({ code: "ARTIFACT_STORAGE_UNAVAILABLE" });
  });
});
