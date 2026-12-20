import { describe, expect, test } from "bun:test";
import { AllowedOrigins } from "./allowed-origins.ts";

describe("allowed origins", () => {
  test("a local address is one under all its names, with the same scheme and port", () => {
    const origins = new AllowedOrigins();
    origins.allowPublic("http://127.0.0.1:3000");
    for (const host of ["localhost", "127.0.0.1", "[::1]"])
      expect(origins.has(`http://${host}:3000`)).toBe(true);
    expect(origins.has("http://localhost:3001")).toBe(false);
    expect(origins.has("https://localhost:3000")).toBe(false);
    expect(origins.address()).toBe("http://127.0.0.1:3000");
  });

  test("a public address has no other names", () => {
    const origins = new AllowedOrigins();
    origins.allowPublic("https://hub.acme.test");
    expect(origins.has("https://hub.acme.test")).toBe(true);
    expect(origins.has("https://localhost")).toBe(false);
  });
});
