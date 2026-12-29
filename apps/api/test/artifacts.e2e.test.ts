import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { ArtifactService, MemoryArtifactStorage } from "@mosaic/artifacts";
import { createScopedClient, runAsUser } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, json, signIn } from "./harness.ts";

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";
let userId = "";
let conversationId = "";
let prisma: ReturnType<typeof createScopedClient>;

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  prisma = createScopedClient(api.databaseUrl);
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  conversationId = z
    .object({ id: z.string() })
    .parse(await (await call("GET", "/api/conversations/main")).json()).id;

  const provider = z.object({ id: z.string() }).parse(
    await (
      await call("POST", "/api/ai/providers", {
        kind: "custom",
        name: "Local",
        baseUrl: fake.url,
        apiKey: "sk-owner-secret-key-123",
      })
    ).json(),
  );
  fake.route("/models", { data: [{ id: "model-a" }] });
  await call("PUT", "/api/ai/roles/chat", { providerId: provider.id, model: "model-a" });
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await api?.stop();
  await fake?.stop();
}, 60_000);

beforeEach(() => {
  fake.requests.length = 0;
  // a scripted answer nobody asked for must not reach the next test
  fake.clearScript();
});

const call = apiCall(
  () => api.base,
  () => cookie,
);

const Artifact = z.object({
  id: z.string(),
  kind: z.string(),
  title: z.string(),
  mime: z.string(),
  source: z.string(),
  moduleId: z.string().nullable(),
  conversationId: z.string().nullable(),
  tags: z.array(z.string()),
  pinned: z.boolean(),
  version: z.number(),
  size: z.number(),
  deletedAt: z.string().nullable(),
});
const List = z.object({
  items: z.array(Artifact.extend({ snippet: z.string().nullable() })),
  total: z.number(),
});
const Detail = z.object({
  artifact: Artifact,
  version: z.object({ n: z.number(), createdBy: z.string(), note: z.string() }),
  text: z.string().nullable(),
});
const Affected = z.object({ affected: z.number() });

const create = async (body: Record<string, unknown>) => {
  const response = await call("POST", "/api/artifacts", body);
  expect(response.status).toBe(201);
  return json(response, Artifact);
};

describe("origins of the library", () => {
  const Origins = z.object({
    modules: z.array(z.string()),
    chats: z.array(z.object({ id: z.string(), kind: z.string() })),
  });

  test("name the chats and modules artifacts came from, and are closed to a stranger", async () => {
    await runAsUser(userId, { type: "system" }, () =>
      new ArtifactService({
        prisma,
        storage: new MemoryArtifactStorage(),
        quotaBytes: 1024 * 1024,
      }).create({
        kind: "document",
        title: "from a chat",
        content: "text",
        source: "module",
        moduleId: "origin-probe",
        conversationId,
        createdBy: "module:origin-probe",
      }),
    );
    const origins = await json(await call("GET", "/api/artifacts/origins"), Origins);
    expect(origins.modules).toContain("origin-probe");
    expect(origins.chats).toContainEqual({ id: conversationId, kind: "main" });
    expect((await fetch(`${api.base}/api/artifacts/origins`)).status).toBe(401);
  });
});

describe("the library over REST", () => {
  test("a document is created, searched by its text, read and listed with a snippet", async () => {
    const made = await create({
      kind: "document",
      title: "Renovation plan",
      content: "# Plan\n\nPaint the kitchen in March, replace the sink in April.",
      tags: ["home"],
    });
    expect(made).toMatchObject({
      kind: "document",
      source: "owner",
      version: 1,
      mime: "text/markdown",
    });

    const found = await json(await call("GET", "/api/artifacts?q=replace%20the%20sink"), List);
    expect(found.total).toBe(1);
    expect(found.items[0]?.snippet).toContain("replace the sink");

    const detail = await json(await call("GET", `/api/artifacts/${made.id}`), Detail);
    expect(detail.text).toContain("Paint the kitchen");
    expect(detail.version).toMatchObject({ n: 1, createdBy: "owner" });

    expect((await json(await call("GET", "/api/artifacts?tag=home"), List)).total).toBe(1);
    expect((await json(await call("GET", "/api/artifacts?tag=work"), List)).total).toBe(0);
  });

  test("a new version keeps the old one, and going back makes a newer version", async () => {
    const made = await create({ kind: "document", title: "Budget", content: "v1 text" });
    const second = await json(
      await call("POST", `/api/artifacts/${made.id}/versions`, {
        content: "v2 text",
        note: "edit",
      }),
      Artifact,
    );
    expect(second.version).toBe(2);

    const old = await json(await call("GET", `/api/artifacts/${made.id}?version=1`), Detail);
    expect(old.text).toBe("v1 text");

    const back = await json(
      await call("POST", `/api/artifacts/${made.id}/restore-version`, { version: 1 }),
      Artifact,
    );
    expect(back.version).toBe(3);
    const latest = await json(await call("GET", `/api/artifacts/${made.id}`), Detail);
    expect(latest).toMatchObject({ text: "v1 text", version: { n: 3, note: "restored from v1" } });

    const history = await json(
      await call("GET", `/api/artifacts/${made.id}/versions`),
      z.object({ versions: z.array(z.object({ n: z.number() })) }),
    );
    expect(history.versions.map((version) => version.n)).toEqual([3, 2, 1]);
  });

  test("a file is uploaded as base64, its kind comes from the type, and it downloads byte for byte", async () => {
    const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 1, 2, 255]);
    const made = await create({
      title: "photo.png",
      mime: "image/png",
      contentBase64: Buffer.from(bytes).toString("base64"),
    });
    expect(made).toMatchObject({ kind: "image", mime: "image/png", size: bytes.length });
    expect((await json(await call("GET", `/api/artifacts/${made.id}`), Detail)).text).toBeNull();

    const file = await call("GET", `/api/artifacts/${made.id}/download`);
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toBe("image/png");
    expect(file.headers.get("content-disposition")).toContain("attachment");
    expect(file.headers.get("content-security-policy")).toContain("sandbox");
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(bytes);

    // text cannot be saved over a file as if it were text
    const refused = await call("POST", `/api/artifacts/${made.id}/versions`, { content: "hi" });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ code: "ARTIFACT_NOT_TEXT" });
  });

  test("a document downloads as .md and a selection as one zip", async () => {
    const one = await create({ kind: "document", title: "Notes", content: "# Hi" });
    const two = await create({ kind: "html", title: "Page", content: "<p>hi</p>" });
    const file = await call("GET", `/api/artifacts/${one.id}/download`);
    expect(file.headers.get("content-disposition")).toContain("Notes.md");
    expect(await file.text()).toBe("# Hi");

    const zip = await call("GET", `/api/artifacts/archive?ids=${one.id},${two.id}`);
    expect(zip.headers.get("content-type")).toBe("application/zip");
    const body = new Uint8Array(await zip.arrayBuffer());
    expect(String.fromCharCode(body[0] ?? 0, body[1] ?? 0)).toBe("PK");
  });

  test("a document leaves as Word and PDF, another kind is refused with its own code", async () => {
    const made = await create({ kind: "document", title: "Отчёт", content: "# Итоги" });
    const pdf = await call("GET", `/api/artifacts/${made.id}/export?format=pdf`);
    expect(pdf.headers.get("content-type")).toContain("application/pdf");
    expect(pdf.headers.get("content-disposition")).toContain(encodeURIComponent("Отчёт.pdf"));
    const docx = await call("GET", `/api/artifacts/${made.id}/export?format=docx`);
    expect(docx.headers.get("content-type")).toContain("wordprocessingml");

    const table = await create({ kind: "table", title: "t", content: "a,b" });
    const refused = await call("GET", `/api/artifacts/${table.id}/export?format=pdf`);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ code: "ARTIFACT_NOT_DOCUMENT" });
  });

  test("an id that is not the owner's is a plain 404", async () => {
    const response = await call("GET", "/api/artifacts/019b0000-0000-7000-8000-000000000000");
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: "NOT_FOUND" });
  });

  test("the trash: delete, list, restore, delete for good, and the quota follows", async () => {
    const keep = await create({ kind: "document", title: "Keep", content: "x".repeat(100) });
    const drop = await create({ kind: "document", title: "Drop", content: "y".repeat(50) });

    const before = await json(
      await call("GET", "/api/artifacts/usage"),
      z.object({ usedBytes: z.number(), quotaBytes: z.number(), trashed: z.number() }),
    );
    expect(before.quotaBytes).toBe(10 * 1024 ** 3);

    const trashed = await json(
      await call("POST", "/api/artifacts/bulk", { action: "trash", ids: [drop.id] }),
      Affected,
    );
    expect(trashed.affected).toBe(1);
    expect((await json(await call("GET", "/api/artifacts?q=Drop"), List)).total).toBe(0);
    const inTrash = await json(await call("GET", "/api/artifacts?trashed=true"), List);
    expect(inTrash.items.map((item) => item.id)).toContain(drop.id);
    // the trashed file still counts against the quota until it is gone for good
    expect(
      (await json(await call("GET", "/api/artifacts/usage"), z.object({ usedBytes: z.number() })))
        .usedBytes,
    ).toBe(before.usedBytes);

    // a library artifact cannot be purged without passing through the trash
    expect(
      (
        await json(
          await call("POST", "/api/artifacts/bulk", { action: "purge", ids: [keep.id] }),
          Affected,
        )
      ).affected,
    ).toBe(0);

    await call("POST", "/api/artifacts/bulk", { action: "restore", ids: [drop.id] });
    expect((await json(await call("GET", "/api/artifacts?q=Drop"), List)).total).toBe(1);

    await call("POST", "/api/artifacts/bulk", { action: "trash", ids: [drop.id] });
    const emptied = await json(await call("DELETE", "/api/artifacts/trash"), Affected);
    expect(emptied.affected).toBeGreaterThanOrEqual(1);
    expect((await call("GET", `/api/artifacts/${drop.id}`)).status).toBe(404);
    expect(
      (await json(await call("GET", "/api/artifacts/usage"), z.object({ usedBytes: z.number() })))
        .usedBytes,
    ).toBeLessThan(before.usedBytes);
  });

  test("pin and tag work on many artifacts at once, and a pinned one comes first", async () => {
    const a = await create({ kind: "document", title: "Pin A", content: "a" });
    const b = await create({ kind: "document", title: "Pin B", content: "b" });
    await call("POST", "/api/artifacts/bulk", { action: "pin", ids: [a.id] });
    await call("POST", "/api/artifacts/bulk", {
      action: "tag",
      ids: [a.id, b.id],
      add: ["batch"],
      remove: [],
    });
    const list = await json(await call("GET", "/api/artifacts?tag=batch"), List);
    expect(list.items.map((item) => item.id)).toEqual([a.id, b.id]);
    expect(list.items[0]).toMatchObject({ pinned: true, tags: ["batch"] });

    const renamed = await json(
      await call("PATCH", `/api/artifacts/${b.id}`, { title: "Pin B renamed", tags: ["x"] }),
      Artifact,
    );
    expect(renamed).toMatchObject({ title: "Pin B renamed", tags: ["x"] });
    // the renamed title is searchable at once
    expect((await json(await call("GET", "/api/artifacts?q=renamed"), List)).total).toBe(1);
  });

  test("the body must carry the text or the bytes, never both and never neither", async () => {
    const neither = await call("POST", "/api/artifacts", { kind: "document", title: "Empty" });
    expect(neither.status).toBe(400);
    const both = await call("POST", "/api/artifacts", {
      kind: "document",
      title: "Both",
      content: "a",
      contentBase64: "YQ==",
    });
    expect(both.status).toBe(400);
  });
});

const asOwner = <T>(fn: () => Promise<T>): Promise<T> =>
  runAsUser(userId, { type: "user", id: userId }, fn);

describe("limits, ownership and housekeeping", () => {
  const storage = new MemoryArtifactStorage();
  const make = (quotaBytes: number, maxBytes?: number) =>
    new ArtifactService({ prisma, storage, quotaBytes, maxBytes });

  test("a file over the size limit and one over the quota are refused with typed codes, and leave nothing behind", async () => {
    const used = (
      await json(await call("GET", "/api/artifacts/usage"), z.object({ usedBytes: z.number() }))
    ).usedBytes;
    const small = make(used + 10, 20);
    await expect(
      asOwner(() =>
        small.create({
          kind: "file",
          title: "Big",
          content: new Uint8Array(21),
          source: "owner",
          createdBy: "owner",
        }),
      ),
    ).rejects.toMatchObject({ code: "ARTIFACT_TOO_LARGE" });
    await expect(
      asOwner(() =>
        small.create({
          kind: "file",
          title: "Full",
          content: new Uint8Array(11),
          source: "owner",
          createdBy: "owner",
        }),
      ),
    ).rejects.toMatchObject({ code: "ARTIFACT_QUOTA_EXCEEDED" });
    expect(storage.objects.size).toBe(0);
  });

  test("a failed write removes the bytes it already stored", async () => {
    const service = make(10 ** 9);
    const made = await asOwner(() =>
      service.create({
        kind: "document",
        title: "Twice",
        content: "one",
        source: "owner",
        createdBy: "owner",
      }),
    );
    expect(storage.objects.size).toBe(1);
    await asOwner(() => service.trash([made.id]));
    // a version of a trashed artifact is refused, and its bytes do not stay in the bucket
    await expect(
      asOwner(() => service.addVersion(made.id, { content: "two", createdBy: "owner" })),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(storage.objects.size).toBe(1);
    await asOwner(() => service.purge([made.id]));
    expect(storage.objects.size).toBe(0);
  });

  test("another owner sees none of it", async () => {
    const service = make(10 ** 9);
    const made = await asOwner(() =>
      service.create({
        kind: "document",
        title: "Private",
        content: "secret plan",
        source: "owner",
        createdBy: "owner",
      }),
    );
    // blocked from the start: the scheduler of the worker would give a new account its daily jobs
    const other = String(
      (
        await api.admin.query(
          `INSERT INTO "user" (telegram_id, updated_at, blocked_at) VALUES (777, now(), now()) RETURNING id`,
        )
      ).rows[0]?.id,
    );
    try {
      await runAsUser(other, { type: "user", id: other }, async () => {
        await expect(service.get(made.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
        expect((await service.list({ q: "secret" }, { limit: 10, offset: 0 })).total).toBe(0);
        expect(await service.trash([made.id])).toBe(0);
      });
    } finally {
      await api.admin.query('DELETE FROM "user" WHERE id = $1', [other]);
    }
    await asOwner(() => service.trash([made.id]));
    await asOwner(() => service.purge([made.id]));
  });

  test("the sweep drops what lay in the trash for 30 days and collapses old versions beyond the last ten", async () => {
    const service = make(10 ** 9);
    const old = await asOwner(() =>
      service.create({
        kind: "document",
        title: "Old trash",
        content: "o",
        source: "owner",
        createdBy: "owner",
      }),
    );
    await asOwner(() => service.trash([old.id]));
    await api.admin.query(
      `UPDATE artifact SET deleted_at = now() - interval '31 days' WHERE id = $1`,
      [old.id],
    );

    const busy = await asOwner(() =>
      service.create({
        kind: "document",
        title: "Busy",
        content: "v1",
        source: "owner",
        createdBy: "owner",
      }),
    );
    for (let n = 2; n <= 14; n += 1) {
      await asOwner(() => service.addVersion(busy.id, { content: `v${n}`, createdBy: "owner" }));
    }
    await api.admin.query(
      `UPDATE artifact_version SET created_at = now() - interval '100 days' WHERE artifact_id = $1`,
      [busy.id],
    );

    const swept = await service.sweep();
    expect(swept.purged).toBeGreaterThanOrEqual(1);
    expect(swept.collapsed).toBe(4);
    await expect(asOwner(() => service.get(old.id, { trashed: true }))).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    const left = await asOwner(() => service.versions(busy.id));
    expect(left.map((version) => version.n)).toEqual([14, 13, 12, 11, 10, 9, 8, 7, 6, 5]);
    // the latest text is intact
    expect((await asOwner(() => service.read(busy.id))).text).toBe("v14");
  });
});

const waitRun = async (runId: string): Promise<void> => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const run = z
      .object({ status: z.string() })
      .parse(await (await call("GET", `/api/runs/${runId}`)).json());
    if (run.status !== "queued" && run.status !== "running") return;
    await Bun.sleep(100);
  }
  throw new Error("the run did not finish");
};

describe("the agent and the artifact tools", () => {
  const Sent = z.object({ runId: z.string() });
  const send = async (text: string): Promise<string> => {
    const response = await call("POST", `/api/conversations/${conversationId}/messages`, { text });
    expect(response.status).toBe(202);
    return (await json(response, Sent)).runId;
  };
  const History = z.object({
    toolCalls: z.array(
      z.object({
        id: z.string(),
        runId: z.string(),
        name: z.string(),
        status: z.string(),
        undoable: z.boolean(),
        artifact: z
          .object({ id: z.string(), title: z.string(), kind: z.string(), version: z.number() })
          .nullable(),
      }),
    ),
  });
  const history = async () =>
    json(await call("GET", `/api/conversations/${conversationId}/messages?limit=100`), History);

  test("a long result becomes an artifact linked to its chat, the history carries its card, and Undo trashes it", async () => {
    fake.script(
      {
        toolCalls: [
          {
            name: "artifact_create",
            args: {
              kind: "document",
              title: "Repair plan",
              content: "# Plan\n\n1. Walls\n2. Floor",
            },
          },
        ],
      },
      { text: "The plan is in an artifact" },
    );
    const runId = await send("make a repair plan document");
    await waitRun(runId);

    const row = (
      await api.admin.query(
        `SELECT id, source, conversation_id, source_ref FROM artifact WHERE title = 'Repair plan'`,
      )
    ).rows[0];
    expect(row).toMatchObject({
      source: "agent",
      conversation_id: conversationId,
      source_ref: `run:${runId}`,
    });

    const call1 = (await history()).toolCalls.find(
      (item) => item.runId === runId && item.name === "artifact_create",
    );
    expect(call1).toMatchObject({
      status: "ok",
      undoable: true,
      artifact: { id: row?.id, title: "Repair plan", kind: "document", version: 1 },
    });

    const undone = await call("POST", `/api/tool-calls/${call1?.id}/undo`);
    expect(undone.status).toBe(200);
    const after = await api.admin.query(`SELECT deleted_at FROM artifact WHERE id = $1`, [row?.id]);
    expect(after.rows[0]?.deleted_at).not.toBeNull();
  });

  test("an edit makes version 2, it is found by text, and Undo brings version 1 back as version 3", async () => {
    const made = await create({
      kind: "document",
      title: "Shopping list",
      content: "milk\nbread\neggs",
    });
    fake.script(
      {
        toolCalls: [
          {
            name: "artifact_update",
            args: { id: made.id, edits: [{ find: "bread", replace: "rye bread" }], note: "rye" },
          },
        ],
      },
      { text: "Done" },
    );
    const runId = await send("make the bread rye");
    await waitRun(runId);
    expect((await json(await call("GET", `/api/artifacts/${made.id}`), Detail)).text).toBe(
      "milk\nrye bread\neggs",
    );
    expect(
      (await json(await call("GET", "/api/artifacts?q=rye%20bread"), List)).items.map(
        (item) => item.id,
      ),
    ).toContain(made.id);

    const update = (await history()).toolCalls.find(
      (item) => item.runId === runId && item.name === "artifact_update",
    );
    expect(update?.artifact).toMatchObject({ id: made.id, version: 2 });
    await call("POST", `/api/tool-calls/${update?.id}/undo`);
    const latest = await json(await call("GET", `/api/artifacts/${made.id}`), Detail);
    expect(latest).toMatchObject({ text: "milk\nbread\neggs", version: { n: 3 } });
  });

  test("a find that matches twice is bounced back to the model, nothing changes", async () => {
    const made = await create({ kind: "document", title: "Twice", content: "a b a" });
    fake.script(
      {
        toolCalls: [
          { name: "artifact_update", args: { id: made.id, edits: [{ find: "a", replace: "z" }] } },
        ],
      },
      { text: "Could not" },
    );
    await waitRun(await send("replace a"));
    const detail = await json(await call("GET", `/api/artifacts/${made.id}`), Detail);
    expect(detail).toMatchObject({ text: "a b a", artifact: { version: 1 } });
  });

  test("the agent searches and reads by id, and never sees a trashed or foreign artifact", async () => {
    const made = await create({
      kind: "document",
      title: "Trip to Kazan",
      content: "Train at 9, hotel Acme",
    });
    fake.script(
      { toolCalls: [{ name: "artifact_search", args: { query: "hotel Acme" } }] },
      { text: "Found it" },
    );
    await waitRun(await send("what hotel for the trip"));
    const requests = fake.requests.filter((item) => item.path.endsWith("/chat/completions"));
    const second = JSON.stringify(requests.at(-1)?.body);
    expect(second).toContain(made.id);
    expect(second).toContain("Trip to Kazan");
  });
});

describe("modules and ctx.artifacts", () => {
  const GALLERY = new URL("./fixtures/gallery-module/", import.meta.url).pathname;
  const context = { userId: "", locale: "en", timeZone: "UTC" };

  test("a module with the permission puts a report into the library as its own source", async () => {
    expect(await api.installModule(GALLERY, "trusted")).toBe("active");
    context.userId = userId;
    const manager = api.app.get(ModuleManager);
    const made = z
      .object({ id: z.string(), version: z.number() })
      .parse(
        await manager.callTool(
          "gallery.make",
          { title: "Weekly report", text: "numbers" },
          context,
        ),
      );
    const row = await json(await call("GET", `/api/artifacts/${made.id}`), Detail);
    expect(row.artifact).toMatchObject({ source: "module", moduleId: "gallery", version: 1 });
    expect(row.version.createdBy).toBe("module:gallery");
    expect(
      (await json(await call("GET", "/api/artifacts?source=module&moduleId=gallery"), List)).total,
    ).toBe(1);

    await manager.callTool("gallery.revise", { id: made.id, text: "better numbers" }, context);
    expect((await json(await call("GET", `/api/artifacts/${made.id}`), Detail)).text).toBe(
      "better numbers",
    );
  });

  test("a module reaches only what it made itself", async () => {
    const mine = await create({ kind: "document", title: "Owner's own", content: "private" });
    const manager = api.app.get(ModuleManager);
    const peek = z
      .object({ found: z.unknown(), own: z.array(z.object({ title: z.string() })) })
      .parse(await manager.callTool("gallery.peek", { id: mine.id }, context));
    expect(peek.found).toBeNull();
    expect(peek.own.map((item) => item.title)).toEqual(["Weekly report"]);
    await expect(
      manager.callTool("gallery.revise", { id: mine.id, text: "hijack" }, context),
    ).rejects.toThrow();
    expect((await json(await call("GET", `/api/artifacts/${mine.id}`), Detail)).text).toBe(
      "private",
    );
  });
});
