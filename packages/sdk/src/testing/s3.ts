import { holdControl } from "./control.ts";
import { waitFor } from "./docker.ts";
import { S3_ACCESS_KEY, S3_PORT, S3_SECRET_KEY, s3Service } from "./services.ts";

export interface TestS3 {
  endpoint: string;
  accessKey: string;
  secretKey: string;
  /** a bucket name nobody has used; the bucket itself is not made */
  bucket(label: string): string;
  stop(): Promise<void>;
}

/** The shared S3 store of the tests */
export async function startTestS3(): Promise<TestS3> {
  const control = await holdControl();
  try {
    const service = await s3Service();
    control.uses(service.name);
    const endpoint = `http://127.0.0.1:${service.port(S3_PORT)}`;
    // the health route answers before the store takes requests, so a signed read is what tells
    const probe = new Bun.S3Client({
      endpoint,
      accessKeyId: S3_ACCESS_KEY,
      secretAccessKey: S3_SECRET_KEY,
      bucket: "ready-probe",
    });
    await waitFor(
      () =>
        probe
          .file("missing")
          .text()
          .then(
            () => true,
            (error: unknown) => String(error).includes("bucket does not exist"),
          ),
      "S3",
    );
    const suffix = crypto.randomUUID().slice(0, 8);
    return {
      endpoint,
      accessKey: S3_ACCESS_KEY,
      secretKey: S3_SECRET_KEY,
      bucket: (label) => `${label}-${suffix}`,
      stop: () => control.release(),
    };
  } catch (error: unknown) {
    await control.release();
    throw error;
  }
}
