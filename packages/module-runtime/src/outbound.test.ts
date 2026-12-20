import { describe, expect, test } from "bun:test";
import { createEndpointGuard } from "@mosaic/ai";
import { ctxFetch } from "./ctx/outbound.ts";
import { isListedHost } from "./network-hosts.ts";
import { type OutboundTransport, performOutbound } from "./outbound.ts";
import { OutboundRequestSchema } from "./outbound-wire.ts";
import { PermissionDenied } from "./permission-denied.ts";

interface Sent {
  url: string;
  method: string | undefined;
  headers: Record<string, string>;
  body: string;
}

/** `ctx.http.fetch` of a module with these hosts, wired to the core over a transport */
const moduleFetch = (listed: string[], transport: OutboundTransport) =>
  ctxFetch((_method, params) =>
    performOutbound({ slug: "feed", listed, transport }, OutboundRequestSchema.parse(params)),
  );

function client(network: string[], answer: (url: URL) => Response | Promise<Response>) {
  const sent: Sent[] = [];
  const fetch = moduleFetch(network, async (url, init) => {
    sent.push({
      url: url.href,
      method: init.method,
      headers: Object.fromEntries(new Headers(init.headers)),
      body: init.body instanceof Uint8Array ? new TextDecoder().decode(init.body) : "",
    });
    return answer(url);
  });
  return { fetch, sent };
}

const redirect = (to: string, status = 302): Response =>
  new Response(null, { status, headers: { location: to } });

const listed = (address: string, entries: string[]): boolean =>
  isListedHost(new URL(address), entries);

describe("hosts of permissions.network", () => {
  test("a plain entry is that host on the port of https", () => {
    expect(listed("https://api.acme.test/x", ["api.acme.test"])).toBe(true);
    expect(listed("https://API.Acme.Test/", ["api.acme.test"])).toBe(true);
    expect(listed("https://api.acme.test:8443/", ["api.acme.test"])).toBe(false);
    expect(listed("https://api.acme.test:8443/", ["api.acme.test:8443"])).toBe(true);
    expect(listed("https://api.acme.test/", ["api.acme.test:443"])).toBe(true);
    expect(listed("https://acme.test/", ["api.acme.test"])).toBe(false);
  });

  test("a wildcard opens subdomains only, on the boundary of the domain", () => {
    expect(listed("https://cdn.acme.test/", ["*.acme.test"])).toBe(true);
    expect(listed("https://a.b.acme.test/", ["*.acme.test"])).toBe(true);
    expect(listed("https://acme.test/", ["*.acme.test"])).toBe(false);
    expect(listed("https://evilacme.test/", ["*.acme.test"])).toBe(false);
    expect(listed("https://acme.test.evil.example/", ["*.acme.test"])).toBe(false);
  });

  test("a wildcard over a whole zone opens nothing", () => {
    expect(listed("https://acme.test/", ["*.test"])).toBe(false);
    expect(listed("https://acme.test/", ["*"])).toBe(false);
  });
});

describe("ctx.http.fetch", () => {
  test("sends the request and returns the bytes, without cookies either way", async () => {
    const { fetch, sent } = client(["api.acme.test"], () =>
      Response.json({ ok: true }, { headers: { "set-cookie": "a=b", "x-seen": "yes" } }),
    );
    const answer = await fetch({
      url: "https://api.acme.test/items",
      method: "POST",
      headers: { cookie: "session=1", host: "evil.example", "content-type": "text/plain" },
      body: "hello",
    });
    expect(answer.status).toBe(200);
    expect(JSON.parse(new TextDecoder().decode(answer.body))).toEqual({ ok: true });
    expect(answer.headers["x-seen"]).toBe("yes");
    expect(answer.headers["set-cookie"]).toBeUndefined();
    expect(sent).toEqual([
      {
        url: "https://api.acme.test/items",
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: "hello",
      },
    ]);
  });

  test.each([
    "http://api.acme.test/",
    "https://other.test/",
    "https://user:pass@api.acme.test/",
    "file:///etc/hosts",
    "not a url",
  ])("refuses %s before anything is sent", async (url) => {
    const { fetch, sent } = client(["api.acme.test"], () => new Response("no"));
    await expect(fetch({ url })).rejects.toBeInstanceOf(PermissionDenied);
    expect(sent).toEqual([]);
  });

  test("follows a redirect to a listed host without the headers of the first one", async () => {
    const { fetch, sent } = client(["api.acme.test", "*.cdn.test"], (url) =>
      url.host === "api.acme.test" ? redirect("https://a.cdn.test/file") : new Response("file"),
    );
    const answer = await fetch({
      url: "https://api.acme.test/get",
      headers: { authorization: "Bearer mock" },
    });
    expect(answer.url).toBe("https://a.cdn.test/file");
    expect(sent.map((item) => item.headers)).toEqual([{ authorization: "Bearer mock" }, {}]);
  });

  test("turns a redirected POST into a GET without its body", async () => {
    const { fetch, sent } = client(["api.acme.test"], (url) =>
      url.pathname === "/post" ? redirect("/done", 303) : new Response("done"),
    );
    await fetch({ url: "https://api.acme.test/post", method: "POST", body: "token=mock" });
    expect(sent.map((item) => [item.method, item.body])).toEqual([
      ["POST", "token=mock"],
      ["GET", ""],
    ]);
  });

  test("never carries a body to another origin", async () => {
    const { fetch, sent } = client(["api.acme.test", "other.acme.test"], () =>
      redirect("https://other.acme.test/", 307),
    );
    await expect(
      fetch({ url: "https://api.acme.test/", method: "POST", body: "token=mock" }),
    ).rejects.toThrow("redirected a request with a body");
    expect(sent).toHaveLength(1);
  });

  test("refuses a redirect to a host outside the manifest and to plain http", async () => {
    for (const to of ["https://evil.example/", "http://api.acme.test/"]) {
      const { fetch, sent } = client(["api.acme.test"], () => redirect(to));
      await expect(fetch({ url: "https://api.acme.test/" })).rejects.toBeInstanceOf(
        PermissionDenied,
      );
      expect(sent).toHaveLength(1);
    }
  });

  test("stops after three redirects", async () => {
    const { fetch, sent } = client(["api.acme.test"], () => redirect("/again"));
    await expect(fetch({ url: "https://api.acme.test/" })).rejects.toThrow("Too many redirects");
    expect(sent).toHaveLength(4);
  });

  test("fails an answer longer than the limit", async () => {
    const { fetch } = client(["api.acme.test"], () => new Response("x".repeat(100)));
    await expect(fetch({ url: "https://api.acme.test/", maxBytes: 99 })).rejects.toThrow(
      "larger than 99 bytes",
    );
  });

  test("gives up after the timeout and does not repeat the query of the address", async () => {
    const outcome = client(["api.acme.test"], () => Promise.reject(new Error("socket closed")));
    const failed = outcome.fetch({ url: "https://api.acme.test/?key=mock-key" });
    await expect(failed).rejects.toThrow("Request to api.acme.test failed: socket closed");
    const slow = client(["api.acme.test"], async () => {
      await Bun.sleep(30);
      throw new Error("aborted");
    });
    await expect(slow.fetch({ url: "https://api.acme.test/", timeoutMs: 5 })).rejects.toThrow(
      "no answer within 5 ms",
    );
  });

  test("the guard of the core keeps private addresses closed even when they are listed", async () => {
    const guard = createEndpointGuard({ allowPrivate: false, allowHttp: false });
    const fetch = moduleFetch(["127.0.0.1", "169.254.169.254"], (url, init) =>
      guard.guardedFetch(url, init),
    );
    for (const url of ["https://127.0.0.1/", "https://169.254.169.254/"]) {
      await expect(fetch({ url })).rejects.toThrow("Local and private addresses are not allowed");
    }
  });
});
