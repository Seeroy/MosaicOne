import { describe, expect, test } from "bun:test";
import { clearedSessionCookie, readSessionCookie, sessionCookie } from "./session-cookie.ts";

describe("session cookie", () => {
  test("reads the token among other cookies", () => {
    expect(readSessionCookie("a=1; mosaic_session=tok-en_1; b=2")).toBe("tok-en_1");
  });

  test("returns null when it is absent or empty", () => {
    expect(readSessionCookie(undefined)).toBeNull();
    expect(readSessionCookie("a=1")).toBeNull();
    expect(readSessionCookie("mosaic_session=")).toBeNull();
  });

  test("is HttpOnly and Lax, and Secure only over https", () => {
    const plain = sessionCookie("t", new Date(Date.now() + 60_000), false);
    expect(plain).toContain("HttpOnly");
    expect(plain).toContain("SameSite=Lax");
    expect(plain).not.toContain("Secure");
    expect(sessionCookie("t", new Date(Date.now() + 60_000), true)).toContain("; Secure");
  });

  test("clearing sets Max-Age to zero", () => {
    expect(clearedSessionCookie(false)).toContain("Max-Age=0");
  });
});
