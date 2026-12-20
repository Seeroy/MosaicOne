import { describe, expect, test } from "bun:test";
import { base32Decode, base32Encode, totpCode, verifyTotp } from "./totp.ts";

// the secret of the RFC 6238 test vectors: ASCII "12345678901234567890"
const SECRET = base32Encode(Buffer.from("12345678901234567890"));

describe("totp", () => {
  test("matches the RFC 6238 vectors (last six digits of the SHA-1 codes)", () => {
    expect(totpCode(SECRET, Math.floor(59 / 30))).toBe("287082");
    expect(totpCode(SECRET, Math.floor(1111111109 / 30))).toBe("081804");
    expect(totpCode(SECRET, Math.floor(20000000000 / 30))).toBe("353130");
  });

  test("base32 round-trips", () => {
    expect(base32Decode(SECRET).toString()).toBe("12345678901234567890");
  });

  test("accepts one step of drift, refuses a replay and anything else", () => {
    const now = new Date(59_000);
    const step = verifyTotp(SECRET, "287082", now);
    expect(step).toBe(1);
    expect(verifyTotp(SECRET, "287082", now, step)).toBeNull();
    expect(verifyTotp(SECRET, "287082", new Date(59_000 + 30_000))).toBe(1);
    expect(verifyTotp(SECRET, "287082", new Date(59_000 + 90_000))).toBeNull();
    expect(verifyTotp(SECRET, "12345", now)).toBeNull();
    expect(verifyTotp(SECRET, "abcdef", now)).toBeNull();
  });
});
