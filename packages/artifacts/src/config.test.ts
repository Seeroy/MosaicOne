import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { artifactEnvShape, createArtifactStorage } from "./config.ts";
import { S3ArtifactStorage } from "./s3-storage.ts";
import { FileArtifactStorage } from "./storage.ts";

const envOf = (
  values: Record<string, string>,
  mode: "development" | "production" | "test" = "production",
) => ({ ...z.object(artifactEnvShape).parse(values), NODE_ENV: mode });

const S3 = {
  S3_ENDPOINT: "http://s3:9000",
  S3_ACCESS_KEY: "mosaic",
  S3_SECRET_KEY: "acme-secret",
};

describe("choice of the artifact storage", () => {
  test("S3 wins over a directory", () => {
    const storage = createArtifactStorage(
      envOf({ ...S3, ARTIFACTS_DIR: "/data/artifacts" }, "test"),
    );
    expect(storage).toBeInstanceOf(S3ArtifactStorage);
  });

  test("the location names no credentials", () => {
    const storage = new S3ArtifactStorage({
      endpoint: "https://user:pass@s3.acme.test/store/",
      accessKey: "mosaic",
      secretKey: "acme-secret",
      bucket: "files",
    });
    expect(storage.location).toBe("https://s3.acme.test/store/files");
  });

  test("a directory serves only tests", () => {
    const only = { ARTIFACTS_DIR: "/data/artifacts" };
    expect(() => createArtifactStorage(envOf(only))).toThrow("Artifacts need S3");
    expect(createArtifactStorage(envOf(only, "test"))).toBeInstanceOf(FileArtifactStorage);
  });

  test("nothing at all and an endpoint without keys are startup errors that show no secret", () => {
    expect(() => createArtifactStorage(envOf({}))).toThrow("Artifacts need S3");
    expect(() =>
      createArtifactStorage(envOf({ S3_ENDPOINT: S3.S3_ENDPOINT, S3_SECRET_KEY: "acme-secret" })),
    ).toThrow(/^S3_ENDPOINT needs S3_ACCESS_KEY and S3_SECRET_KEY$/);
  });
});
