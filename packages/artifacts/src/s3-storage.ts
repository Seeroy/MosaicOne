import { createHash, createHmac, randomUUID } from "node:crypto";
import { AppError } from "@mosaic/core";
import { ArtifactErrors } from "./errors.ts";
import type { ArtifactStorage } from "./storage.ts";

export interface S3Config {
  endpoint: string;
  accessKey: string;
  secretKey: string;
  bucket: string;
  /** SigV4 region; S3-compatible stores mostly ignore it, AWS needs the real one */
  region?: string | undefined;
}

const DEFAULT_REGION = "us-east-1";
/** objects of the self check, never part of the library */
const PROBE_PREFIX = ".mosaic/";
/** answers that mean the settings are wrong; anything else means the store cannot be reached or is unwell */
const REFUSALS = new Set([
  "AccessDenied",
  "AllAccessDisabled",
  "AuthorizationHeaderMalformed",
  "IllegalLocationConstraintException",
  "InvalidLocationConstraint",
  "InvalidAccessKeyId",
  "InvalidBucketName",
  "InvalidRequest",
  "NoSuchBucket",
  "PermanentRedirect",
  "SignatureDoesNotMatch",
]);

const codeOf = (error: unknown): string =>
  error instanceof Error && "code" in error && typeof error.code === "string"
    ? error.code
    : "Unknown";

/** Only the code of the store travels on: its messages and the request may name keys */
function storageError(code: string, cause?: unknown): AppError {
  return new AppError(
    REFUSALS.has(code)
      ? ArtifactErrors.ARTIFACT_STORAGE_REJECTED
      : ArtifactErrors.ARTIFACT_STORAGE_UNAVAILABLE,
    { detail: `the storage answered ${code}`, cause },
  );
}

const failure = (error: unknown): AppError =>
  error instanceof AppError ? error : storageError(codeOf(error), error);

/** One line for a log, without keys */
export const describeStorageError = (error: unknown): string =>
  error instanceof AppError ? `${error.code}, ${error.message}` : String(error);

const sha256 = (data: string): string => createHash("sha256").update(data).digest("hex");

const hmac = (key: string | Buffer, data: string): Buffer =>
  createHmac("sha256", key).update(data).digest();

/** Bun's client cannot sign a bucket-level request, so it is signed here (SigV4, path style) */
async function createBucket(config: S3Config, named = true): Promise<void> {
  const region = config.region ?? DEFAULT_REGION;
  const url = new URL(`${config.endpoint.replace(/\/$/, "")}/${config.bucket}`);
  // AWS refuses a bucket outside its default region unless the body names the region
  const body =
    !named || region === DEFAULT_REGION
      ? ""
      : `<CreateBucketConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><LocationConstraint>${region}</LocationConstraint></CreateBucketConfiguration>`;
  const amzDate = new Date().toISOString().replaceAll(/[-:]|\.\d{3}/g, "");
  const day = amzDate.slice(0, 8);
  const payload = sha256(body);
  const headers = `host:${url.host}\nx-amz-content-sha256:${payload}\nx-amz-date:${amzDate}\n`;
  const signed = "host;x-amz-content-sha256;x-amz-date";
  const canonical = `PUT\n${url.pathname}\n\n${headers}\n${signed}\n${payload}`;
  const scope = `${day}/${region}/s3/aws4_request`;
  const toSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${sha256(canonical)}`;
  const signingKey = hmac(
    hmac(hmac(hmac(`AWS4${config.secretKey}`, day), region), "s3"),
    "aws4_request",
  );
  const signature = createHmac("sha256", signingKey).update(toSign).digest("hex");
  const response = await fetch(url, {
    method: "PUT",
    headers: {
      "x-amz-content-sha256": payload,
      "x-amz-date": amzDate,
      authorization: `AWS4-HMAC-SHA256 Credential=${config.accessKey}/${scope}, SignedHeaders=${signed}, Signature=${signature}`,
    },
    ...(body !== "" && { body }),
  });
  const answer = await response.text();
  // 409: the bucket is there already
  if (response.ok || response.status === 409) return;
  const code = /<Code>(\w+)<\/Code>/.exec(answer)?.[1] ?? `HTTP${response.status}`;
  // stores without regions refuse a name they do not know
  if (code === "InvalidLocationConstraint" && body !== "") return createBucket(config, false);
  throw storageError(code);
}

/** Where a store is, for logs and the move marker: no credentials in it */
function locationOf({ endpoint, bucket }: S3Config): string {
  const url = new URL(endpoint);
  return `${url.protocol}//${url.host}${url.pathname.replace(/\/$/, "")}/${bucket}`;
}

/** S3-compatible storage through Bun's built-in client: the bundled RustFS or any external S3 */
export class S3ArtifactStorage implements ArtifactStorage {
  private readonly client: Bun.S3Client;
  readonly location: string;

  constructor(private readonly config: S3Config) {
    this.location = locationOf(config);
    this.client = new Bun.S3Client({
      endpoint: config.endpoint,
      accessKeyId: config.accessKey,
      secretAccessKey: config.secretKey,
      bucket: config.bucket,
      ...(config.region !== undefined && { region: config.region }),
    });
  }

  /** A missing bucket is made on the spot if the keys allow it, then the request is repeated */
  private async request<Result>(send: () => Promise<Result>): Promise<Result> {
    try {
      return await send();
    } catch (error: unknown) {
      if (codeOf(error) !== "NoSuchBucket") throw failure(error);
    }
    try {
      await createBucket(this.config);
      return await send();
    } catch (error: unknown) {
      throw failure(error);
    }
  }

  /** Writes, reads and removes a probe object: exactly what the hub needs from the store */
  async verify(): Promise<void> {
    const key = `${PROBE_PREFIX}probe-${randomUUID()}`;
    await this.put(key, new TextEncoder().encode(key), "text/plain");
    await this.get(key);
    await this.delete(key);
  }

  async put(key: string, bytes: Uint8Array, mime: string): Promise<void> {
    await this.request(() => this.client.write(key, bytes, { type: mime }));
  }

  // `exists` answers a bare false or an unnamed error, reading says what is wrong
  async get(key: string): Promise<Uint8Array | null> {
    return this.request(async () => {
      try {
        return await this.client.file(key).bytes();
      } catch (error: unknown) {
        if (codeOf(error) === "NoSuchKey") return null;
        throw error;
      }
    });
  }

  async delete(key: string): Promise<void> {
    await this.request(() => this.client.delete(key));
  }
}
