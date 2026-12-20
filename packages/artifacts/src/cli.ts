// usage: storage check    write, read and delete a probe object in the configured S3
import { loadEnv } from "@mosaic/core";
import { z } from "zod";
import { artifactEnvShape, s3ConfigOf } from "./config.ts";
import { describeStorageError, S3ArtifactStorage } from "./s3-storage.ts";

try {
  if (process.argv[2] !== "check") throw new Error("usage: storage check");
  const config = s3ConfigOf(loadEnv(z.object(artifactEnvShape)));
  if (!config) throw new Error("Set S3_ENDPOINT, S3_ACCESS_KEY and S3_SECRET_KEY");
  const storage = new S3ArtifactStorage(config);
  await storage.verify();
  process.stdout.write(`${storage.location}: write, read and delete work\n`);
} catch (error: unknown) {
  console.error(describeStorageError(error));
  process.exit(1);
}
