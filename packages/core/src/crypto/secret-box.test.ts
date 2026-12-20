import { describe, expect, test } from "bun:test";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { SecretBox } from "./secret-box.ts";

const key = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64");

describe("SecretBox", () => {
  test("opens what it sealed, never the same ciphertext twice", () => {
    const box = new SecretBox(key());
    const first = box.seal("JBSWY3DPEHPK3PXP");
    expect(first).not.toBe(box.seal("JBSWY3DPEHPK3PXP"));
    expect(box.open(first)).toEqual({ plain: "JBSWY3DPEHPK3PXP", needsReencrypt: false });
  });

  test("a rotated box opens old values and asks to reencrypt them", () => {
    const oldKey = key();
    const sealed = new SecretBox(oldKey).seal("secret");
    expect(new SecretBox(key(), oldKey).open(sealed)).toEqual({
      plain: "secret",
      needsReencrypt: true,
    });
  });

  test("a previous key given to the process reaches every box made after it", () => {
    const oldKey = key();
    const sealed = new SecretBox(oldKey).seal("secret");
    const next = key();
    SecretBox.acceptPrevious(oldKey);
    expect(new SecretBox(next).open(sealed).plain).toBe("secret");
    SecretBox.acceptPrevious(undefined);
    expect(() => new SecretBox(next).open(sealed)).toThrow();
  });

  test("tampering is detected", () => {
    const box = new SecretBox(key());
    const parts = box.seal("secret").split(".");
    parts[4] = Buffer.from("other").toString("base64url");
    expect(() => box.open(parts.join("."))).toThrow();
  });

  test("a key of the wrong size is rejected at startup", () => {
    expect(() => new SecretBox(Buffer.from("short").toString("base64"))).toThrow(/32 bytes/);
  });

  test("a value sealed for one place does not open in another", () => {
    const box = new SecretBox(key());
    const sealed = box.seal("secret", "ai_provider.api_key.p1");
    expect(box.open(sealed, "ai_provider.api_key.p1").plain).toBe("secret");
    expect(() => box.open(sealed, "ai_provider.api_key.p2")).toThrow();
    expect(() => box.open(sealed)).toThrow();
  });

  test("the sealing key is not the configured one", () => {
    const raw = key();
    const sealed = new SecretBox(raw).seal("secret");
    const [, keyId, iv, tag, data] = sealed.split(".");
    // reading it as a value of the first format, with the raw key, must fail
    const decipher = (): Buffer => {
      const d = createDecipheriv(
        "aes-256-gcm",
        Buffer.from(raw, "base64"),
        Buffer.from(iv ?? "", "base64url"),
      );
      d.setAuthTag(Buffer.from(tag ?? "", "base64url"));
      return Buffer.concat([d.update(Buffer.from(data ?? "", "base64url")), d.final()]);
    };
    expect(keyId).toBeDefined();
    expect(decipher).toThrow();
  });

  test("a value of the first format still opens, without a context, and asks to be sealed again", () => {
    const raw = key();
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", Buffer.from(raw, "base64"), iv);
    const data = Buffer.concat([cipher.update("old secret", "utf8"), cipher.final()]);
    const keyId = new Bun.CryptoHasher("sha256")
      .update(Buffer.from(raw, "base64"))
      .digest("base64url")
      .slice(0, 8);
    const legacy = [
      "v1",
      keyId,
      ...[iv, cipher.getAuthTag(), data].map((part) => part.toString("base64url")),
    ].join(".");
    expect(new SecretBox(raw).open(legacy)).toEqual({ plain: "old secret", needsReencrypt: true });
  });
});
