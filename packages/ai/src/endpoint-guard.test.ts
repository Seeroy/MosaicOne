import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createEndpointGuard,
  createPrivateFetch,
  createStrictEndpointGuard,
  EndpointRejectedError,
} from "./endpoint-guard.ts";

const HOST = "pinned.acme.test";
let cert = "";
let secure: ReturnType<typeof Bun.serve>;
let plain: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  const dir = mkdtempSync(join(tmpdir(), "mosaic-guard-"));
  const made = Bun.spawnSync([
    "openssl",
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-keyout",
    join(dir, "k.pem"),
    "-out",
    join(dir, "c.pem"),
    "-days",
    "2",
    "-subj",
    `/CN=${HOST}`,
    "-addext",
    `subjectAltName=DNS:${HOST}`,
  ]);
  if (made.exitCode !== 0) throw new Error("openssl is needed to make a test certificate");
  cert = readFileSync(join(dir, "c.pem"), "utf8");
  secure = Bun.serve({
    port: 0,
    tls: { cert, key: readFileSync(join(dir, "k.pem"), "utf8") },
    fetch: (request) =>
      new URL(request.url).pathname === "/go"
        ? new Response(null, { status: 302, headers: { location: "http://169.254.169.254/" } })
        : new Response(`host=${request.headers.get("host")}`),
  });
  plain = Bun.serve({ port: 0, fetch: () => new Response("private service") });
});
afterAll(() => {
  void secure.stop(true);
  void plain.stop(true);
});

describe("https is pinned to the address that was checked", () => {
  test("a name that turns private right after the check is not looked up again", async () => {
    const answers = [["8.8.4.4"], ["127.0.0.1"]];
    let lookups = 0;
    const guard = createEndpointGuard(
      { allowPrivate: false, allowHttp: false },
      {
        // the second answer is the rebinding: it would reach the inside if the name were resolved again
        resolve: async () => answers[Math.min(lookups++, 1)] ?? null,
        ca: cert,
        dial: () => "127.0.0.1",
      },
    );
    const response = await guard.guardedFetch(`https://${HOST}:${secure.port}/page`);
    expect(await response.text()).toBe(`host=${HOST}:${secure.port}`);
    expect(lookups).toBe(1);
    // the next request sees the private answer and is refused before any connection
    await expect(guard.guardedFetch(`https://${HOST}:${secure.port}/page`)).rejects.toBeInstanceOf(
      EndpointRejectedError,
    );
  });

  test("a certificate of another name is refused although the address matches", async () => {
    const guard = createEndpointGuard(
      { allowPrivate: false, allowHttp: false },
      { resolve: async () => ["8.8.4.4"], ca: cert, dial: () => "127.0.0.1" },
    );
    await expect(
      guard.guardedFetch(`https://other.acme.test:${secure.port}/page`),
    ).rejects.toThrow();
  });

  test("a redirect is refused, or handed back when the caller follows it itself", async () => {
    const guard = createEndpointGuard(
      { allowPrivate: false, allowHttp: false },
      { resolve: async () => ["8.8.4.4"], ca: cert, dial: () => "127.0.0.1" },
    );
    const address = `https://${HOST}:${secure.port}/go`;
    await expect(guard.guardedFetch(address)).rejects.toThrow();
    const handed = await guard.guardedFetch(address, { redirect: "manual" });
    expect(handed.status).toBe(302);
    expect(handed.headers.get("location")).toBe("http://169.254.169.254/");
  });
});

const url = (): string => `http://127.0.0.1:${plain.port}/`;

describe("the permission for private addresses", () => {
  test("on, it opens a private address for the guard that serves providers", async () => {
    const guard = createEndpointGuard({ allowPrivate: true, allowHttp: true });
    expect(await (await guard.guardedFetch(url())).text()).toBe("private service");
  });

  test("the guard of the web, skill sources, remote servers and statistics refuses it all the same", async () => {
    const strict = createStrictEndpointGuard({ allowHttp: true });
    await expect(strict.guardedFetch(url())).rejects.toBeInstanceOf(EndpointRejectedError);
    expect((await strict.checkEndpoint(url())).ok).toBe(false);
  });

  test("a provider at a private address works through its own origin only", async () => {
    const strict = createStrictEndpointGuard({ allowHttp: true });
    const provider = createPrivateFetch(`http://127.0.0.1:${plain.port}/v1`, strict.guardedFetch);
    expect(await (await provider(url())).text()).toBe("private service");
    // another private origin is not covered by the permission
    const other = Bun.serve({ port: 0, fetch: () => new Response("other") });
    await expect(provider(`http://127.0.0.1:${other.port}/`)).rejects.toBeInstanceOf(
      EndpointRejectedError,
    );
    await other.stop(true);
  });
});
