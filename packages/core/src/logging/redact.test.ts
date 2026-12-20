import { describe, expect, test } from "bun:test";
import { redact } from "./redact.ts";

describe("redact", () => {
  test("hides keys, bearer tokens, bot tokens and secret query parameters", () => {
    const text = redact(
      "call failed: sk-abcdef123456 Bearer abc.def-ghi 123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw https://x.test/a?key=SECRET&b=1 mo_abcdefghij12",
    );
    expect(text).not.toMatch(/abcdef123456|abc\.def|AAHdq|SECRET|abcdefghij12/);
    expect(text).toContain("b=1");
  });

  test("hides a bot token inside a Bot API address", () => {
    const address =
      "https://api.telegram.org/file/bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/a";
    expect(redact(address)).toBe("https://api.telegram.org/file/bot<bot-token>/a");
  });

  test("leaves ordinary text alone", () => {
    expect(redact("provider answered 429 after 3 tries")).toBe(
      "provider answered 429 after 3 tries",
    );
  });
});

describe("redact passwords in addresses", () => {
  test("hides the password of a Redis or Postgres address", () => {
    expect(redact("connect redis://:hunter2hunter2@redis:6379 failed")).toBe(
      "connect redis://:...@redis:6379 failed",
    );
    expect(redact("postgresql://mosaic:hunter2@postgres:5432/mosaic")).toBe(
      "postgresql://mosaic:...@postgres:5432/mosaic",
    );
    expect(redact("https://hub.acme.test:8443/path")).toBe("https://hub.acme.test:8443/path");
  });
});
