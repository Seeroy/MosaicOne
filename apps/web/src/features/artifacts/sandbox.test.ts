import { describe, expect, test } from "bun:test";
import { SANDBOX_ATTRIBUTES, SANDBOX_CSP, sandboxDocument } from "./sandbox.ts";

describe("the artifact sandbox", () => {
  test("the frame gets scripts only: never the origin of the app, a top navigation or popups", () => {
    expect(SANDBOX_ATTRIBUTES.split(" ")).toEqual(["allow-scripts"]);
    expect(SANDBOX_ATTRIBUTES).not.toContain("allow-same-origin");
  });

  test("the policy blocks the network: nothing loads, connects, frames or submits", () => {
    expect(SANDBOX_CSP).toContain("default-src 'none'");
    expect(SANDBOX_CSP).toContain("form-action 'none'");
    expect(SANDBOX_CSP).toContain("base-uri 'none'");
    // nothing may send a request out: img and media take only inline data
    expect(SANDBOX_CSP).not.toMatch(/https?:|connect-src|frame-src|\*/);
  });

  test("the policy is the first thing in the document, before whatever the artifact writes", () => {
    const html = '<script>fetch("https://evil.test")</script><p>hi</p>';
    const doc = sandboxDocument(html, "html");
    expect(doc.indexOf("Content-Security-Policy")).toBeGreaterThan(-1);
    expect(doc.indexOf("Content-Security-Policy")).toBeLessThan(doc.indexOf("<script>"));
    expect(doc.endsWith(html)).toBe(true);
  });

  test("an svg is wrapped into a page with the same policy", () => {
    const doc = sandboxDocument('<svg xmlns="http://www.w3.org/2000/svg"></svg>', "svg");
    expect(doc.indexOf("Content-Security-Policy")).toBeLessThan(doc.indexOf("<svg"));
    expect(doc).toContain("<body");
  });

  test("the colours of the theme come after the policy and before the page", () => {
    const theme = "<style>:root{--mosaic-accent:#f5a623}</style>";
    const doc = sandboxDocument("<p>hi</p>", "html", theme);
    expect(doc.indexOf(theme)).toBeGreaterThan(doc.indexOf("Content-Security-Policy"));
    expect(doc.indexOf(theme)).toBeLessThan(doc.indexOf("<p>"));
  });

  test("the bridge comes after the policy and before the page", () => {
    const doc = sandboxDocument("<script>page()</script>", "html", "", "<script>bridge()</script>");
    expect(doc.indexOf("bridge()")).toBeGreaterThan(doc.indexOf("Content-Security-Policy"));
    expect(doc.indexOf("bridge()")).toBeLessThan(doc.indexOf("page()"));
    expect(doc).toContain('http-equiv="x-dns-prefetch-control" content="off"');
  });
});

describe("what the policy of the page cannot hold", () => {
  test("the app refuses every frame that loads an address, and name lookups ahead of time", async () => {
    const { default: config } = await import("../../../next.config.ts");
    const rules = (await config.headers?.()) ?? [];
    const all = rules.find((rule) => rule.source === "/:path*")?.headers ?? [];
    const policy = all.find((header) => header.key === "Content-Security-Policy")?.value ?? "";
    expect(policy.split("; ")).toContain("frame-src 'none'");
    // an srcdoc page inherits this policy, so a script rule here would silence the pages
    expect(policy).not.toMatch(/script-src|default-src/);
    expect(all).toContainEqual({ key: "X-DNS-Prefetch-Control", value: "off" });
    expect(SANDBOX_CSP).toContain("webrtc 'block'");
  });
});
