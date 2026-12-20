import { describe, expect, test } from "bun:test";
import config from "../../next.config.ts";

async function headerValues(): Promise<Map<string, string>> {
  const rules = (await config.headers?.()) ?? [];
  const all = rules.find((rule) => rule.source === "/:path*");
  return new Map((all?.headers ?? []).map((header) => [header.key, header.value]));
}

describe("security headers of the web app", () => {
  test("keep referrers, sniffing and powers in check", async () => {
    const headers = await headerValues();
    expect(headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Permissions-Policy")).toContain("geolocation=()");
    expect(config.poweredByHeader).toBe(false);
  });

  test("let only the hub and Telegram Web frame it", async () => {
    const policy = (await headerValues()).get("Content-Security-Policy") ?? "";
    const ancestors = policy.split("; ").find((part) => part.startsWith("frame-ancestors"));
    expect(ancestors).toBe(
      "frame-ancestors 'self' https://web.telegram.org https://webk.telegram.org https://webz.telegram.org",
    );
    expect(policy).toContain("frame-src 'none'");
  });
});
