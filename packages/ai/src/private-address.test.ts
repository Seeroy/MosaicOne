import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  checkPrivateEndpoint,
  connectionFetch,
  createEndpointGuard,
  createPrivateFetch,
  isOwnNetworkIp,
  ProviderRegistry,
} from "./index.ts";

const guard = createEndpointGuard({ allowPrivate: false, allowHttp: false });
const refused = { name: "EndpointRejectedError" };

let server: ReturnType<typeof Bun.serve>;
let base: string;
const hosts: string[] = [];

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      hosts.push(request.headers.get("host") ?? "");
      if (new URL(request.url).pathname === "/v1/away")
        return Response.redirect("http://169.254.169.254/latest", 302);
      return Response.json({ ok: true });
    },
  });
  base = `http://localhost:${server.port}/v1`;
});
afterAll(async () => {
  await server.stop(true);
});
beforeEach(() => {
  hosts.length = 0;
});

describe("what a private address permission covers", () => {
  test("loopback and the private ranges, never link-local or a metadata service", () => {
    for (const ip of [
      "127.0.0.1",
      "10.1.2.3",
      "172.16.0.1",
      "172.31.255.255",
      "192.168.65.254",
      "100.64.0.1",
      "::1",
      "fd12:3456::1",
      "::ffff:192.168.0.1",
    ]) {
      expect([ip, isOwnNetworkIp(ip)]).toEqual([ip, true]);
    }
    for (const ip of [
      "169.254.169.254",
      "169.254.0.1",
      "100.100.100.200",
      "0.0.0.0",
      "224.0.0.1",
      "8.8.8.8",
      "172.32.0.1",
      "::",
      "fe80::1",
      "fd00:ec2::254",
      "fd20:ce::254",
      "::ffff:169.254.169.254",
      "2002:7f00:1::1",
      "nonsense",
    ]) {
      expect([ip, isOwnNetworkIp(ip)]).toEqual([ip, false]);
    }
  });

  test("an address is checked before it is stored", async () => {
    expect(await checkPrivateEndpoint("http://localhost:11434/v1/")).toEqual({
      ok: true,
      url: "http://localhost:11434/v1",
    });
    for (const url of [
      "http://169.254.169.254/v1",
      "http://[fe80::1]:11434/v1",
      "http://0.0.0.0:11434/v1",
      "http://8.8.8.8/v1",
      "ftp://127.0.0.1/v1",
      "http://user:pw@127.0.0.1/v1",
    ]) {
      expect([url, (await checkPrivateEndpoint(url)).ok]).toEqual([url, false]);
    }
  });
});

describe("the fetch of a permitted connection", () => {
  test("reaches the address under its own name, which the plain guard refuses", async () => {
    await expect(guard.guardedFetch(`${base}/models`)).rejects.toMatchObject(refused);
    const permitted = createPrivateFetch(base, guard.guardedFetch);
    expect((await permitted(`${base}/models`)).status).toBe(200);
    expect(hosts).toEqual([`localhost:${server.port}`]);
  });

  test("covers that origin alone", async () => {
    const permitted = createPrivateFetch(base, guard.guardedFetch);
    await expect(permitted(`http://127.0.0.1:${server.port}/v1/models`)).rejects.toMatchObject(
      refused,
    );
    await expect(permitted("http://localhost:1/v1/models")).rejects.toMatchObject(refused);
    await expect(permitted("http://169.254.169.254/latest")).rejects.toMatchObject(refused);
    expect(hosts).toEqual([]);
  });

  test("follows no redirect, even when asked to hand it over", async () => {
    const permitted = createPrivateFetch(base, guard.guardedFetch);
    await expect(permitted(`${base}/away`)).rejects.toThrow();
    await expect(permitted(`${base}/away`, { redirect: "manual" })).rejects.toThrow();
  });

  test("belongs to a connection of Ollama, and only while its address is the one confirmed", async () => {
    const registry = new ProviderRegistry();
    const ask = (kind: string, privateUrl: string | null): Promise<Response> =>
      connectionFetch(
        registry.adapterFor(kind),
        { baseUrl: base, privateUrl },
        guard.guardedFetch,
      )(`${base}/models`);
    expect((await ask("ollama", base)).status).toBe(200);
    await expect(ask("ollama", null)).rejects.toMatchObject(refused);
    await expect(ask("ollama", "http://localhost:1/v1")).rejects.toMatchObject(refused);
    await expect(ask("custom", base)).rejects.toMatchObject(refused);
  });
});
