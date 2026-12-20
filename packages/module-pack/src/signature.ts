import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  type KeyObject,
  sign,
  verify,
} from "node:crypto";
import { z } from "zod";

export const SIGNATURE_FILE = "signature.json";

export type SignatureStatus = "signed" | "unsigned" | "invalid";

export interface SignatureCheck {
  status: SignatureStatus;
  /** sha256 of the raw public key, hex; null when the package carries no readable key */
  publisherKey: string | null;
}

const SignatureFileSchema = z.object({
  alg: z.literal("ed25519"),
  /** raw 32-byte public key, base64 */
  publicKey: z.string(),
  /** signature of the content digest, base64 */
  value: z.string(),
});

// DER prefix of an Ed25519 SubjectPublicKeyInfo: the raw key follows it
const SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

const sha256 = (data: Uint8Array | string): string =>
  createHash("sha256").update(data).digest("hex");

/** Fingerprints of the author's own keys; the packages of the catalog are signed with one of them */
export const OFFICIAL_PUBLISHER_KEYS: readonly string[] = [
  "2ed7e7e67fd268f952e35389dfd46fd76f51dff8843167a5a5ed4bf44a71f007",
];

/** A package is official when its signature holds and the key is one of the author's */
export function isOfficial(
  check: SignatureCheck,
  keys: readonly string[] = OFFICIAL_PUBLISHER_KEYS,
): boolean {
  return (
    check.status === "signed" && check.publisherKey !== null && keys.includes(check.publisherKey)
  );
}

/** What a publisher key is known by: sha256 of its raw bytes, from the base64 form `keygen` prints */
export const keyFingerprint = (publicKey: string): string =>
  sha256(Buffer.from(publicKey, "base64"));

/** Digest of every file but the signature itself, independent of zip layout and entry order */
export function contentDigest(files: Readonly<Record<string, Uint8Array>>): string {
  const lines = Object.entries(files)
    .filter(([path]) => path !== SIGNATURE_FILE)
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([path, data]) => `${path}\n${sha256(data)}\n`);
  return sha256(lines.join(""));
}

const rawPublicKey = (key: KeyObject): Buffer =>
  key.export({ format: "der", type: "spki" }).subarray(SPKI_PREFIX.length);

/** A fresh publisher key pair: the private key as PKCS#8 PEM to keep secret, the public key as base64 */
export function generatePublisherKey(): { privateKeyPem: string; publicKey: string } {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  return {
    privateKeyPem: privateKey.export({ format: "pem", type: "pkcs8" }).toString(),
    publicKey: rawPublicKey(publicKey).toString("base64"),
  };
}

/** The `signature.json` content for these files, made with the publisher's private key */
export function signFiles(
  files: Readonly<Record<string, Uint8Array>>,
  privateKeyPem: string,
): Uint8Array<ArrayBuffer> {
  const privateKey = createPrivateKey(privateKeyPem);
  const publicKey = createPublicKey(privateKey);
  const value = sign(null, Buffer.from(contentDigest(files)), privateKey).toString("base64");
  const body = { alg: "ed25519", publicKey: rawPublicKey(publicKey).toString("base64"), value };
  return new TextEncoder().encode(`${JSON.stringify(body, null, 2)}\n`);
}

/** Never throws: a missing file is `unsigned`, anything that does not verify is `invalid` */
export function checkSignature(files: Readonly<Record<string, Uint8Array>>): SignatureCheck {
  const raw = files[SIGNATURE_FILE];
  if (!raw) return { status: "unsigned", publisherKey: null };
  try {
    const parsed = SignatureFileSchema.safeParse(JSON.parse(new TextDecoder().decode(raw)));
    if (!parsed.success) return { status: "invalid", publisherKey: null };
    const rawKey = Buffer.from(parsed.data.publicKey, "base64");
    if (rawKey.length !== 32) return { status: "invalid", publisherKey: null };
    const publisherKey = sha256(rawKey);
    const key = createPublicKey({
      key: Buffer.concat([SPKI_PREFIX, rawKey]),
      format: "der",
      type: "spki",
    });
    const ok = verify(
      null,
      Buffer.from(contentDigest(files)),
      key,
      Buffer.from(parsed.data.value, "base64"),
    );
    return { status: ok ? "signed" : "invalid", publisherKey };
  } catch {
    return { status: "invalid", publisherKey: null };
  }
}
