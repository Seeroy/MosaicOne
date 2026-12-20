import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

interface Key {
  id: string;
  /** the key as it is configured, which sealed the values of the first format */
  bytes: Buffer;
  /** derived for sealing alone, so the same secret may serve other purposes without sharing a key */
  sealing: Buffer;
}

const SEALING_LABEL = "mosaic/secret-box/aes-256-gcm/v2";

export interface Opened {
  plain: string;
  /** encrypted with the previous key; write it back encrypted with the current one */
  needsReencrypt: boolean;
}

function parseKey(value: string, name: string): Key {
  const bytes = Buffer.from(value, "base64");
  if (bytes.length !== 32) throw new Error(`${name} must be 32 bytes in base64`);
  // the id tells which key sealed a value, so a rotated key can still open old rows
  const id = new Bun.CryptoHasher("sha256").update(bytes).digest("base64url").slice(0, 8);
  return {
    id,
    bytes,
    sealing: Buffer.from(hkdfSync("sha256", bytes, Buffer.alloc(0), SEALING_LABEL, 32)),
  };
}

/** format `v2.<keyId>.<iv>.<tag>.<data>`, base64url; `v1` (the raw key, no context) is still opened and asks to be sealed again */
export class SecretBox {
  private static processPrevious: string | undefined;
  private readonly current: Key;
  private readonly keys: Map<string, Key>;

  /** set once at start, so every box of the process opens what the replaced key sealed */
  static acceptPrevious(previousKey: string | undefined): void {
    SecretBox.processPrevious = previousKey;
  }

  constructor(currentKey: string, previousKey = SecretBox.processPrevious) {
    this.current = parseKey(currentKey, "current key");
    this.keys = new Map([[this.current.id, this.current]]);
    if (previousKey) {
      const previous = parseKey(previousKey, "previous key");
      this.keys.set(previous.id, previous);
    }
  }

  /** `context` (the table, column and row of the value) must be given again to open it, so a value cannot be moved elsewhere */
  seal(plain: string, context = ""): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.current.sealing, iv);
    cipher.setAAD(Buffer.from(context));
    const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
    return [
      "v2",
      this.current.id,
      ...[iv, cipher.getAuthTag(), data].map((part) => part.toString("base64url")),
    ].join(".");
  }

  open(sealed: string, context = ""): Opened {
    const [version, keyId, iv, tag, data] = sealed.split(".");
    const key = keyId ? this.keys.get(keyId) : undefined;
    if ((version !== "v1" && version !== "v2") || !key || !iv || !tag || data === undefined) {
      throw new Error("Unknown secret format or key");
    }
    const legacy = version === "v1";
    const decipher = createDecipheriv(
      "aes-256-gcm",
      legacy ? key.bytes : key.sealing,
      Buffer.from(iv, "base64url"),
    );
    if (!legacy) decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(data, "base64url")),
      decipher.final(),
    ]).toString("utf8");
    return { plain, needsReencrypt: legacy || key.id !== this.current.id };
  }
}
