import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { unzipSync } from "fflate";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";
let conversationId = "";

const Id = z.object({ id: z.string() });
const Status = z.object({
  widgetId: z.string(),
  page: z.object({ versionId: z.string(), html: z.string() }).nullable(),
  requests: z.array(z.object({ as: z.string(), tool: z.string() })),
  digest: z.string(),
  access: z.enum(["none", "needed", "granted"]),
  changed: z.boolean(),
});
const Pinned = z.object({
  widgetId: z.string(),
  alreadyThere: z.boolean(),
  board: z.object({ pages: z.array(z.object({ id: z.string(), sources: z.array(z.unknown()) })) }),
});
const Storage = z.object({ entries: z.record(z.string(), z.unknown()) });
const Problem = z.object({ code: z.string() });
const History = z.object({
  toolCalls: z.array(z.object({ id: z.string(), name: z.string(), status: z.string() })),
});

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

const refusal = async (response: Promise<Response>): Promise<string> => {
  const answer = await response;
  return `${answer.status} ${Problem.parse(await answer.json()).code}`;
};

const count = async (query: string): Promise<number> =>
  Number((await api.admin.query(query)).rows[0]?.count);

const page = async (title: string, content: string): Promise<string> =>
  Id.parse(
    await (
      await call("POST", "/artifacts", { title, content, kind: "html", mime: "text/html" })
    ).json(),
  ).id;

const status = async (widgetId: string) =>
  Status.parse(await (await call("GET", `/home/pages/${widgetId}`)).json());

const stored = async (artifactId: string, versionId?: string) =>
  Storage.parse(
    await (
      await call(
        "GET",
        `/artifacts/${artifactId}/storage${versionId ? `?versionId=${versionId}` : ""}`,
      )
    ).json(),
  ).entries;

const save = (artifactId: string, key: string, value: unknown, versionId?: string) =>
  call(
    "PUT",
    `/artifacts/${artifactId}/storage/${key}${versionId ? `?versionId=${versionId}` : ""}`,
    { value },
  );

const allow = async (widgetId: string) => {
  const now = await status(widgetId);
  return call("POST", `/home/pages/${widgetId}/access`, {
    versionId: now.page?.versionId,
    digest: now.digest,
  });
};

/** Waits for the next call of a tool the scripted model makes */
async function ask(tool: string, args: Record<string, unknown>) {
  const calls = async () =>
    History.parse(
      await (await call("GET", `/conversations/${conversationId}/messages`)).json(),
    ).toolCalls.filter((item) => item.name === tool && item.status !== "running");
  const before = new Set((await calls()).map((item) => item.id));
  fake.script({ toolCalls: [{ name: tool, args }] }, { text: "Done" });
  // "widget" loads the tools of the main screen before the model is asked
  await call("POST", `/conversations/${conversationId}/messages`, { text: `widget: ${tool}` });
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const found = (await calls()).find((item) => !before.has(item.id));
    if (found) {
      // the run answers after the call, the next message must not meet it half way
      await Bun.sleep(700);
      return found;
    }
    await Bun.sleep(100);
  }
  throw new Error(`${tool} was not called`);
}

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  const provider = Id.parse(
    await (
      await call("POST", "/ai/providers", {
        kind: "custom",
        name: "Local",
        baseUrl: fake.url,
        apiKey: "sk-owner-secret-key-123",
      })
    ).json(),
  );
  fake.route("/models", { data: [{ id: "model-a" }] });
  await call("PUT", "/ai/roles/chat", { providerId: provider.id, model: "model-a" });
  conversationId = Id.parse(await (await call("GET", "/conversations/main")).json()).id;
}, 240_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

const bare = (path: string, method = "GET") => fetch(`${api.base}/api${path}`, { method });

describe("HTML pages on the main screen", () => {
  let game = "";
  let other = "";
  let widgetId = "";
  let allowedVersion = "";

  test("the owner pins a page; it asks for nothing", async () => {
    game = await page("Acme bird", "<canvas></canvas>");
    other = await page("Globex clock", "<p>clock</p>");
    const pinned = Pinned.parse(
      await (await call("POST", "/home/pages", { artifactId: game })).json(),
    );
    widgetId = pinned.widgetId;
    expect(pinned.board.pages).toMatchObject([{ id: widgetId, sources: [] }]);
    const again = Pinned.parse(
      await (await call("POST", "/home/pages", { artifactId: game })).json(),
    );
    expect(again).toMatchObject({ widgetId, alreadyThere: true });
    expect((await status(widgetId)).access).toBe("none");
    const note = Id.parse(
      await (
        await call("POST", "/artifacts", { title: "Note", content: "# hi", mime: "text/markdown" })
      ).json(),
    );
    expect(await refusal(call("POST", "/home/pages", { artifactId: note.id }))).toBe(
      "409 PAGE_NOT_HTML",
    );
  });

  test("a page keeps its own things, within a quota, and no other page sees them", async () => {
    expect((await save(game, "best", 42)).status).toBe(200);
    expect((await save(game, "best", 43)).status).toBe(200);
    expect(await stored(game)).toEqual({ best: 43 });
    expect(await stored(other)).toEqual({});
    expect(await refusal(save(game, "big", "x".repeat(17_000)))).toBe("409 PAGE_STORAGE_FULL");
    for (const n of [1, 2, 3, 4])
      expect((await save(other, `k${n}`, "x".repeat(16_000))).ok).toBe(true);
    expect(await refusal(save(other, "k5", "x".repeat(16_000)))).toBe("409 PAGE_STORAGE_FULL");
    expect((await save(game, "bad%2Fkey", 1)).status).toBe(400);
    const gone = "018f0000-0000-7000-8000-000000000009";
    expect(await refusal(save(gone, "best", 1))).toBe("404 NOT_FOUND");
    expect((await call("DELETE", `/artifacts/${other}/storage`)).status).toBe(200);
    expect(await stored(other)).toEqual({});
  });

  test("the journal names a page once, not every save", async () => {
    await Bun.sleep(300);
    expect(
      await count(
        `SELECT count(*) FROM audit_log WHERE action = 'page.storage.write' AND resource_id = '${game}'`,
      ),
    ).toBe(1);
  });

  test("under Auto the agent declares data and still cannot allow it", async () => {
    expect(
      (await call("PUT", `/conversations/${conversationId}/confirmation`, { level: "auto_plus" }))
        .status,
    ).toBe(200);
    const added = await ask("home_add_page", {
      artifactId: game,
      data: [{ as: "jobs", tool: "jobs_list" }],
    });
    expect(added.status).toBe("ok");
    expect(await count("SELECT count(*) FROM page_grant")).toBe(0);
    const now = await status(widgetId);
    expect(now).toMatchObject({ access: "needed", changed: false });
    expect(now.requests).toMatchObject([{ as: "jobs", tool: "jobs_list" }]);
    allowedVersion = now.page?.versionId ?? "";
    const data = `/home/pages/${widgetId}/data?versionId=${allowedVersion}`;
    expect(await refusal(call("GET", data))).toBe("409 PAGE_ACCESS_OUTDATED");
    expect(await refusal(save(game, "best", 1, allowedVersion))).toBe("409 PAGE_ACCESS_OUTDATED");
  });

  test("a write tool cannot be declared", async () => {
    await ask("home_add_page", { artifactId: game, data: [{ as: "x", tool: "jobs_create" }] });
    expect((await status(widgetId)).requests).toMatchObject([{ tool: "jobs_list" }]);
  });

  test("the owner allows what the card showed, and only that", async () => {
    const now = await status(widgetId);
    for (const wrong of [
      { versionId: allowedVersion, digest: "0".repeat(64) },
      { versionId: "018f0000-0000-7000-8000-000000000009", digest: now.digest },
    ])
      expect(await refusal(call("POST", `/home/pages/${widgetId}/access`, wrong))).toBe(
        "409 PAGE_ACCESS_OUTDATED",
      );
    expect(Status.parse(await (await allow(widgetId)).json()).access).toBe("granted");
    const data = await call("GET", `/home/pages/${widgetId}/data?versionId=${allowedVersion}`);
    expect(data.status).toBe(200);
    expect(await data.json()).toMatchObject({ problem: null, data: { jobs: { jobs: [] } } });
  });

  test("with data a page writes apart from what it keeps without", async () => {
    expect(await stored(game, allowedVersion)).toEqual({ best: 43 });
    expect((await save(game, "seen", "a job of Acme", allowedVersion)).status).toBe(200);
    expect(await stored(game)).toEqual({ best: 43 });
  });

  test("without the session nothing answers", async () => {
    expect((await bare(`/home/pages/${widgetId}`)).status).toBe(401);
    expect((await bare(`/home/pages/${widgetId}/data?versionId=${allowedVersion}`)).status).toBe(
      401,
    );
    expect((await bare(`/artifacts/${game}/storage`)).status).toBe(401);
  });

  test("the export holds what pages saved and which may read", async () => {
    const queued = await call("POST", "/data/export", {});
    expect(queued.status).toBeLessThan(300);
    const { id } = Id.parse(await queued.json());
    let archive: Response | null = null;
    for (let attempt = 0; attempt < 150 && !archive; attempt += 1) {
      const answer = await call("POST", `/data/exports/${id}/download`, {});
      if (answer.status === 200) archive = answer;
      else await Bun.sleep(200);
    }
    if (!archive) throw new Error("the export did not settle");
    const files = unzipSync(new Uint8Array(await archive.arrayBuffer()));
    const text = new TextDecoder().decode(files["pages.json"]);
    expect(text).toContain("a job of Acme");
    expect(text).toContain(allowedVersion);
  });

  test("an edit of the page takes the access away, from the new version and the old", async () => {
    expect(
      (await call("POST", `/artifacts/${game}/versions`, { content: "<p>changed</p>" })).ok,
    ).toBe(true);
    const now = await status(widgetId);
    expect(now).toMatchObject({ access: "needed", changed: true });
    const latest = now.page?.versionId ?? "";
    for (const version of [allowedVersion, latest]) {
      expect(await refusal(call("GET", `/home/pages/${widgetId}/data?versionId=${version}`))).toBe(
        "409 PAGE_ACCESS_OUTDATED",
      );
      expect(await refusal(call("GET", `/artifacts/${game}/storage?versionId=${version}`))).toBe(
        "409 PAGE_ACCESS_OUTDATED",
      );
    }
    // a version nobody allowed cannot read what was saved beside the data
    expect(await stored(game)).toEqual({ best: 43 });
    expect((await allow(widgetId)).ok).toBe(true);
    expect(await stored(game, latest)).toEqual({ best: 43, seen: "a job of Acme" });
  });

  test("another list of data, a revoke and a removal each end the consent", async () => {
    await ask("home_add_page", {
      artifactId: game,
      data: [{ as: "mine", tool: "jobs_list" }],
    });
    expect(await count("SELECT count(*) FROM page_grant")).toBe(0);
    expect((await allow(widgetId)).ok).toBe(true);
    // the record of the earlier list went with it
    const latest = (await status(widgetId)).page?.versionId ?? "";
    expect(await stored(game, latest)).toEqual({ best: 43 });
    expect((await call("DELETE", `/home/pages/${widgetId}/access`)).status).toBe(200);
    expect((await status(widgetId)).access).toBe("needed");

    expect((await allow(widgetId)).ok).toBe(true);
    // off the screens the widget stays the owner's, with its permission
    const removed = await ask("home_remove_widget", { widgetId });
    expect(removed.status).toBe("ok");
    expect((await status(widgetId)).access).toBe("granted");
    expect((await call("POST", `/tool-calls/${removed.id}/undo`)).status).toBe(200);
    const deleted = await ask("home_delete_widget", { widgetId });
    expect(deleted.status).toBe("ok");
    expect(await count("SELECT count(*) FROM page_grant")).toBe(0);
    expect((await call("GET", `/home/pages/${widgetId}`)).status).toBe(404);
    await Bun.sleep(300);
    expect(
      await count(
        "SELECT count(*) FROM audit_log WHERE action = 'home.page.allow' AND result = 'success'",
      ),
    ).toBe(4);
  });

  test("a page in the trash gets nothing, and deleting all data forgets it all", async () => {
    ({ widgetId } = Pinned.parse(
      await (await call("POST", "/home/pages", { artifactId: game })).json(),
    ));
    await call("POST", "/artifacts/bulk", { action: "trash", ids: [game] });
    expect((await status(widgetId)).page).toBeNull();
    expect(await refusal(call("GET", `/artifacts/${game}/storage`))).toBe("404 NOT_FOUND");
    expect((await call("POST", "/data/delete", { scope: "all", confirm: "delete" })).ok).toBe(true);
    expect(await count("SELECT count(*) FROM page_state")).toBe(0);
    expect(await count("SELECT count(*) FROM page_grant")).toBe(0);
  });
});
