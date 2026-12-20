import { createStrictEndpointGuard, EndpointRejectedError } from "@mosaic/ai";
import { withProductionGuards } from "@mosaic/ai/testing/guards";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import {
  type FakeWeb,
  html,
  json as jsonReply,
  startFakeWeb,
  xml,
} from "@mosaic/web-layer/testing";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

let api: ApiHarness;
let openai: FakeOpenAi;
let web: FakeWeb;
let cookie = "";
let conversationId = "";

const Source = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  url: z.string(),
  enabled: z.boolean(),
});

const call = apiCall(
  () => api.base,
  () => cookie,
);

beforeAll(async () => {
  openai = startFakeOpenAi();
  web = startFakeWeb();
  api = await startApi({ worker: true, searxngUrl: web.url });
  cookie = await signIn(api);
  conversationId = z
    .object({ id: z.string() })
    .parse(await (await call("GET", "/api/conversations/main")).json()).id;

  const provider = await call("POST", "/api/ai/providers", {
    kind: "custom",
    name: "Local",
    baseUrl: openai.url,
    apiKey: "sk-owner-secret-key-123",
  });
  const providerId = z.object({ id: z.string() }).parse(await provider.json()).id;
  openai.route("/models", { data: [{ id: "model-a" }] });
  expect((await call("PUT", "/api/ai/roles/chat", { providerId, model: "model-a" })).status).toBe(
    200,
  );
}, 180_000);

afterAll(async () => {
  await api?.stop();
  await openai?.stop();
  await web?.stop();
}, 60_000);

describe("own sources", () => {
  let sourceId = "";

  test("the list names the built-in sources and starts without feeds of the owner", async () => {
    const list = z
      .object({ builtin: z.array(z.object({ id: z.string() })), custom: z.array(Source) })
      .parse(await (await call("GET", "/api/web/sources")).json());
    expect(list.builtin.map((item) => item.id)).toEqual([
      "hn",
      "wikipedia",
      "arxiv",
      "github",
      "reddit",
      "habr",
    ]);
    expect(list.custom).toEqual([]);
  });

  test("a feed is added once per name, a built-in name and a bad address are refused", async () => {
    web.route("/acme.xml", () =>
      xml(
        `<rss version="2.0"><channel><title>Acme Blog</title><item><title>Kernel 7 is out</title><link>https://acme.test/k7</link><description>Linux</description></item></channel></rss>`,
      ),
    );
    const body = { slug: "acme-blog", title: "Acme Blog", url: `${web.url}/acme.xml` };
    const created = await call("POST", "/api/web/sources", body);
    expect(created.status).toBe(201);
    sourceId = Source.parse(await created.json()).id;

    const again = await call("POST", "/api/web/sources", body);
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ code: "WEB_SOURCE_NAME_TAKEN" });
    expect((await call("POST", "/api/web/sources", { ...body, slug: "hn" })).status).toBe(400);
    expect((await call("POST", "/api/web/sources", { ...body, slug: "Bad Name" })).status).toBe(
      400,
    );
    expect(
      (await call("POST", "/api/web/sources", { ...body, slug: "x", url: "ftp://a.test" })).status,
    ).toBe(400);
  });

  test("a feed can be switched off and changed, an unknown id is a 404", async () => {
    const off = await call("PATCH", `/api/web/sources/${sourceId}`, { enabled: false });
    expect(Source.parse(await off.json())).toMatchObject({ slug: "acme-blog", enabled: false });
    const on = await call("PATCH", `/api/web/sources/${sourceId}`, {
      enabled: true,
      title: "Acme",
    });
    expect(Source.parse(await on.json())).toMatchObject({ enabled: true, title: "Acme" });
    expect((await call("PATCH", `/api/web/sources/${sourceId}`, {})).status).toBe(400);
    const missing = "019b0000-0000-7000-8000-000000000000";
    expect((await call("PATCH", `/api/web/sources/${missing}`, { enabled: false })).status).toBe(
      404,
    );
    expect((await call("DELETE", `/api/web/sources/${missing}`)).status).toBe(404);
  });

  test("the agent searches the web, reads a page and reads the owner's feed by name", async () => {
    web.route("/search", () =>
      jsonReply({
        results: [{ title: "Acme news", url: `${web.url}/news`, content: "Latest from Acme" }],
      }),
    );
    web.route("/robots.txt", () => new Response("", { status: 404 }));
    web.route("/news", () =>
      html(
        `<html><head><title>Acme news</title></head><body><article><p>${"Acme released version seven today. ".repeat(10)}</p></article></body></html>`,
      ),
    );
    openai.script(
      { toolCalls: [{ name: "web_search", args: { query: "acme news" } }] },
      { toolCalls: [{ name: "web_fetch", args: { url: `${web.url}/news` } }] },
      { toolCalls: [{ name: "source_search", args: { source: "acme-blog", query: "kernel" } }] },
      { text: "Done" },
    );
    const sent = await call("POST", `/api/conversations/${conversationId}/messages`, {
      text: "what is new at Acme",
    });
    expect(sent.status).toBe(202);
    const { runId } = z.object({ runId: z.string() }).parse(await sent.json());
    const Run = z.object({
      status: z.string(),
    });
    let run = Run.parse(await (await call("GET", `/api/runs/${runId}`)).json());
    for (let attempt = 0; attempt < 100 && run.status !== "completed"; attempt += 1) {
      await Bun.sleep(100);
      run = Run.parse(await (await call("GET", `/api/runs/${runId}`)).json());
    }
    expect(run.status).toBe("completed");

    const Body = z.object({
      messages: z.array(z.object({ role: z.string(), content: z.string().nullable() })),
    });
    const last = openai.requests.filter((item) => item.path.endsWith("/chat/completions")).at(-1);
    const tools = Body.parse(last?.body)
      .messages.filter((message) => message.role === "tool")
      .map((message) => message.content ?? "");
    expect(tools[0]).toContain("Acme news");
    expect(tools[1]).toContain("Acme released version seven");
    expect(tools[2]).toContain("Kernel 7 is out");
  });

  test("a feed that is switched off is not visible to the agent, a deleted one is gone", async () => {
    await call("PATCH", `/api/web/sources/${sourceId}`, { enabled: false });
    openai.script(
      { toolCalls: [{ name: "source_search", args: { source: "acme-blog" } }] },
      { text: "ok" },
    );
    const sent = await call("POST", `/api/conversations/${conversationId}/messages`, {
      text: "read the blog",
    });
    const { runId } = z.object({ runId: z.string() }).parse(await sent.json());
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const status = z
        .object({ status: z.string() })
        .parse(await (await call("GET", `/api/runs/${runId}`)).json()).status;
      if (status === "completed") break;
      await Bun.sleep(100);
    }
    const last = openai.requests.filter((item) => item.path.endsWith("/chat/completions")).at(-1);
    expect(JSON.stringify(last?.body)).toContain("unknown_source");

    expect((await call("DELETE", `/api/web/sources/${sourceId}`)).status).toBe(204);
    const list = z
      .object({ custom: z.array(Source) })
      .parse(await (await call("GET", "/api/web/sources")).json());
    expect(list.custom).toEqual([]);
  });
});

describe("the guard of production", () => {
  test("refuses a private address, though the tests stand local fixtures in for public hosts", async () => {
    await withProductionGuards(async () => {
      const guard = createStrictEndpointGuard({ allowHttp: true });
      await expect(guard.guardedFetch("http://127.0.0.1:9/")).rejects.toBeInstanceOf(
        EndpointRejectedError,
      );
      expect((await guard.checkEndpoint("http://127.0.0.1:9/")).ok).toBe(false);
    });
  });
});
