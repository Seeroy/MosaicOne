import { z } from "zod";
import { type S3Config, S3ArtifactStorage } from "./s3-storage.ts";
import { type ArtifactStorage, FileArtifactStorage } from "./storage.ts";

/** Fields of the api and worker env that say where artifacts live and how much of it they may take */
export const artifactEnvShape = {
  /** S3-compatible store: the bundled RustFS or any external S3 (ADR-0053) */
  S3_ENDPOINT: z.url().optional(),
  S3_ACCESS_KEY: z.string().min(1).optional(),
  S3_SECRET_KEY: z.string().min(1).optional(),
  S3_BUCKET: z.string().min(3).default("mosaic-artifacts"),
  /** needed only by stores that check it, such as AWS or Yandex Object Storage */
  S3_REGION: z.string().min(1).optional(),
  /** a directory that stands in for S3 in tests */
  ARTIFACTS_DIR: z.string().startsWith("/", "must be an absolute path").optional(),
  /** how much the library may hold, trash included (ADR-0016) */
  ARTIFACT_QUOTA_GB: z.coerce.number().positive().default(10),
};

export type ArtifactEnv = z.output<z.ZodObject<typeof artifactEnvShape>>;

type StorageEnv = Omit<ArtifactEnv, "ARTIFACT_QUOTA_GB"> & {
  NODE_ENV: "development" | "production" | "test";
};

export const quotaBytesOf = (env: Pick<ArtifactEnv, "ARTIFACT_QUOTA_GB">): number =>
  Math.floor(env.ARTIFACT_QUOTA_GB * 1024 ** 3);

/** null without an endpoint; an endpoint without keys is a startup error */
export function s3ConfigOf(env: Omit<StorageEnv, "NODE_ENV" | "ARTIFACTS_DIR">): S3Config | null {
  if (!env.S3_ENDPOINT) return null;
  if (!env.S3_ACCESS_KEY || !env.S3_SECRET_KEY) {
    throw new Error("S3_ENDPOINT needs S3_ACCESS_KEY and S3_SECRET_KEY");
  }
  return {
    endpoint: env.S3_ENDPOINT,
    accessKey: env.S3_ACCESS_KEY,
    secretKey: env.S3_SECRET_KEY,
    bucket: env.S3_BUCKET,
    region: env.S3_REGION,
  };
}

/** A missing store is a startup error, not a failure at the first upload */
export function createArtifactStorage(env: StorageEnv): ArtifactStorage {
  const s3 = s3ConfigOf(env);
  if (s3) return new S3ArtifactStorage(s3);
  if (env.NODE_ENV === "test" && env.ARTIFACTS_DIR) {
    return new FileArtifactStorage(env.ARTIFACTS_DIR);
  }
  throw new Error("Artifacts need S3: set S3_ENDPOINT, S3_ACCESS_KEY and S3_SECRET_KEY");
}
