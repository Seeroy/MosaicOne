import { describe, expect, test } from "bun:test";
import { unzipSync, zipSync } from "fflate";
import { packModule } from "./pack.ts";
import {
  checkSignature,
  generatePublisherKey,
  isOfficial,
  keyFingerprint,
  SIGNATURE_FILE,
  signFiles,
} from "./signature.ts";

const pingDir = new URL("../../module-runtime/test/fixtures/ping-module/", import.meta.url)
  .pathname;
const text = (value: string): Uint8Array => new TextEncoder().encode(value);

describe("package signatures", () => {
  test("only a package signed with the author's key is official", async () => {
    const key = generatePublisherKey();
    const packed = await packModule(pingDir, { signingKeyPem: key.privateKeyPem });
    const check = checkSignature(unzipSync(packed.archive));
    const keys = [keyFingerprint(key.publicKey)];
    expect(isOfficial(check, keys)).toBe(true);
    expect(isOfficial(check, [])).toBe(false);
    expect(isOfficial({ ...check, status: "invalid" }, keys)).toBe(false);
  });

  test("a signed package verifies and names its publisher", async () => {
    const key = generatePublisherKey();
    const packed = await packModule(pingDir, { signingKeyPem: key.privateKeyPem });
    const files = unzipSync(packed.archive);
    expect(Object.keys(files)).toContain(SIGNATURE_FILE);
    const check = checkSignature(files);
    expect(check.status).toBe("signed");
    expect(check.publisherKey).toHaveLength(64);
  });

  test("the same key gives the same publisher, another key another one", () => {
    const files = { "a.txt": text("a") };
    const first = generatePublisherKey();
    const second = generatePublisherKey();
    const sign = (pem: string) =>
      checkSignature({ ...files, [SIGNATURE_FILE]: signFiles(files, pem) });
    expect(sign(first.privateKeyPem).publisherKey).toBe(sign(first.privateKeyPem).publisherKey);
    expect(sign(first.privateKeyPem).publisherKey).not.toBe(
      sign(second.privateKeyPem).publisherKey,
    );
  });

  test("a package without a signature file is unsigned", () => {
    expect(checkSignature({ "a.txt": text("a") })).toEqual({
      status: "unsigned",
      publisherKey: null,
    });
  });

  test("changing a file after signing makes the signature invalid", () => {
    const files = { "a.txt": text("a"), "b.txt": text("b") };
    const signature = signFiles(files, generatePublisherKey().privateKeyPem);
    const tampered = { ...files, "b.txt": text("evil"), [SIGNATURE_FILE]: signature };
    expect(checkSignature(tampered).status).toBe("invalid");
  });

  test("a signature that is not ours to read is invalid, not a crash", () => {
    expect(checkSignature({ [SIGNATURE_FILE]: text("{") }).status).toBe("invalid");
    expect(
      checkSignature({
        [SIGNATURE_FILE]: text(
          JSON.stringify({ alg: "ed25519", publicKey: "AA==", value: "AA==" }),
        ),
      }).status,
    ).toBe("invalid");
  });

  test("zip layout does not change the digest", () => {
    const files = { "a.txt": text("a"), "b.txt": text("b") };
    const signed = {
      ...files,
      [SIGNATURE_FILE]: signFiles(files, generatePublisherKey().privateKeyPem),
    };
    const reordered = unzipSync(
      zipSync({
        [SIGNATURE_FILE]: signed[SIGNATURE_FILE],
        "b.txt": files["b.txt"],
        "a.txt": files["a.txt"],
      }),
    );
    expect(checkSignature(reordered).status).toBe("signed");
  });
});
