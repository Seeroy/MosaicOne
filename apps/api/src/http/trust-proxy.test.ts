import { afterAll, describe, expect, test } from "bun:test";
import express from "express";
import { parseTrustedProxies, plainHttpWarning } from "./trust-proxy.ts";

const servers: Array<{ stop(force?: boolean): void }> = [];

/** the address Express derives for a request from this machine that carries `forwarded` */
async function derived(setting: string | undefined, forwarded: string): Promise<string> {
  const app = express();
  app.set("trust proxy", parseTrustedProxies(setting));
  app.get("/", (request, response) => {
    response.send(request.ip ?? "");
  });
  const listener = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => listener.once("listening", resolve));
  const address = listener.address();
  const port = typeof address === "object" && address !== null ? address.port : 0;
  servers.push({ stop: () => listener.close() });
  const reply = await fetch(`http://127.0.0.1:${port}/`, {
    headers: { "x-forwarded-for": forwarded },
  });
  return reply.text();
}

afterAll(() => {
  for (const server of servers) server.stop();
});

describe("TRUSTED_PROXIES", () => {
  test("parses hops, lists and the unset value", () => {
    expect(parseTrustedProxies(undefined)).toEqual(["loopback"]);
    expect(parseTrustedProxies(" 2 ")).toBe(2);
    expect(parseTrustedProxies("10.0.0.0/8, 172.16.0.0/12")).toEqual([
      "10.0.0.0/8",
      "172.16.0.0/12",
    ]);
  });

  test("a proxy on this machine is trusted when nothing is set", async () => {
    expect(await derived(undefined, "1.2.3.4")).toBe("1.2.3.4");
  });

  test("one hop takes the address the nearest proxy saw, not what the client wrote", async () => {
    expect(await derived("1", "6.6.6.6, 1.2.3.4")).toBe("1.2.3.4");
    expect(await derived("2", "6.6.6.6, 1.2.3.4")).toBe("6.6.6.6");
  });

  test("a list of ranges that leaves this machine out ignores the header", async () => {
    expect(await derived("172.18.0.0/16", "1.2.3.4")).not.toBe("1.2.3.4");
    expect(await derived("127.0.0.1/8, ::1", "1.2.3.4")).toBe("1.2.3.4");
  });
});

describe("plain http behind a proxy", () => {
  const base = { NODE_ENV: "production", PUBLIC_URL: "http://hub.acme.test", TRUSTED_PROXIES: "1" };

  test("is warned about in production only", () => {
    expect(plainHttpWarning(base)).toContain("Secure");
    expect(plainHttpWarning({ ...base, NODE_ENV: "development" })).toBeNull();
    expect(plainHttpWarning({ ...base, PUBLIC_URL: "https://hub.acme.test" })).toBeNull();
    expect(plainHttpWarning({ ...base, TRUSTED_PROXIES: undefined })).toBeNull();
  });
});
