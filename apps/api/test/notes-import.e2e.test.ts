import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { ModuleManager } from "@mosaic/module-runtime";
import { strToU8, zipSync } from "fflate";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

let api: ApiHarness;
let cookie = "";
let userId = "";

const Created = z.object({ id: z.string(), chunks: z.number(), chunkBytes: z.number() });
const Import = z.object({
  id: z.string(),
  status: z.string(),
  errorCode: z.string().nullable(),
  found: z.number(),
  known: z.number(),
  created: z.number(),
  trashed: z.number(),
  attachments: z.number(),
  lost: z.number(),
  attached: z.number(),
  unsaved: z.number(),
  sample: z.array(z.string()),
});
const Notes = z.object({
  notes: z.array(
    z.object({ id: z.string(), title: z.string(), pinned: z.boolean(), updatedAt: z.string() }),
  ),
});

const OLD = new URL("./fixtures/notes-0-1-0/", import.meta.url).pathname;
const MODULE = new URL("../../../modules/notes/", import.meta.url).pathname;

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const call = apiCall(
  () => `${api.base}/api/m/notes`,
  () => cookie,
);

async function upload(source: "keep" | "telegram", file: Uint8Array): Promise<string> {
  const made = await call("POST", "/imports", {
    source,
    fileName: "export.zip",
    bytes: file.length,
  });
  expect(made.status).toBe(201);
  const created = Created.parse(await made.json());
  for (let n = 0; n < created.chunks; n += 1) {
    const piece = file.subarray(n * created.chunkBytes, (n + 1) * created.chunkBytes);
    const put = await call("PUT", `/imports/chunk?id=${created.id}&n=${n}`, {
      data: Buffer.from(piece).toString("base64"),
    });
    expect(put.status).toBe(200);
  }
  return created.id;
}

async function settled(id: string, status: string): Promise<z.output<typeof Import>> {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const row = Import.parse(await (await call("GET", `/imports/one?id=${id}`)).json());
    if (row.status === status) return row;
    if (row.status === "failed") throw new Error(`the import failed: ${row.errorCode}`);
    await Bun.sleep(150);
  }
  throw new Error(`the import never became ${status}`);
}

const keep = (n: number, extra: Record<string, unknown> = {}) =>
  strToU8(
    JSON.stringify({
      title: `Acme note ${n}`,
      textContent: `text ${n}`,
      isTrashed: false,
      createdTimestampUsec: 1_700_000_000_000_000 + n * 1_000_000,
      userEditedTimestampUsec: 1_700_000_000_000_000 + n * 1_000_000,
      ...extra,
    }),
  );

describe("updating the notes module from an installed version", () => {
  test("applies the new migrations and keeps every note", async () => {
    expect(await api.installModule(OLD, "builtin")).toBe("active");
    await api.admin.query(
      "INSERT INTO mod_notes.note (user_id, title, body, pinned) VALUES ($1, 'Kept', 'through the update', true)",
      [userId],
    );
    expect(await api.installModule(MODULE, "builtin")).toBe("active");

    const manager = api.app.get(ModuleManager, { strict: false });
    expect(manager.toolInfo("notes.search")).toBeDefined();
    const listed = Notes.parse(await (await call("GET", "/notes")).json());
    expect(listed.notes).toMatchObject([{ title: "Kept", pinned: true }]);
    const tables = await api.admin.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'mod_notes'",
    );
    expect(tables.rows.map((row) => row.table_name)).toEqual(
      expect.arrayContaining(["note", "import_job", "import_chunk", "import_item", "imported_key"]),
    );
  });
});

describe("importing notes", () => {
  test("a Keep archive is read in the worker, shown, and added only after a yes", async () => {
    // big enough for two pieces: a picture the import never unpacks
    const noise = crypto.getRandomValues(new Uint8Array(60_000));
    const filler = Object.fromEntries(
      Array.from({ length: 60 }, (_, n) => [`Takeout/Keep/picture-${n}.png`, noise]),
    );
    const archive = zipSync({
      "Takeout/Keep/1.json": keep(1, { isPinned: true }),
      "Takeout/Keep/2.json": keep(2),
      "Takeout/Keep/3.json": keep(3, { isTrashed: true }),
      ...filler,
    });
    const id = await upload("keep", archive);
    expect(archive.length).toBeGreaterThan(3 * 1024 * 1024);
    const started = await call("POST", `/imports/start?id=${id}`);
    expect(started.status).toBe(202);
    await Bun.sleep(500);
    const logged = await api.admin.query(
      "SELECT action, resource_name FROM audit_log WHERE resource_id = $1",
      [id],
    );
    expect(logged.rows).toEqual([
      { action: "module.notes.import.upload", resource_name: "export.zip" },
    ]);

    const ready = await settled(id, "ready");
    expect(ready).toMatchObject({ found: 2, known: 0, trashed: 1 });
    expect(ready.sample).toEqual(["Acme note 2", "Acme note 1"]);
    const before = Notes.parse(await (await call("GET", "/notes")).json());
    expect(before.notes.map((note) => note.title)).toEqual(["Kept"]);

    expect((await call("POST", `/imports/apply?id=${id}`)).status).toBe(202);
    expect(await settled(id, "done")).toMatchObject({ created: 2 });
    // a second yes finds the step already behind
    expect((await call("POST", `/imports/apply?id=${id}`)).status).toBe(409);

    const after = Notes.parse(await (await call("GET", "/notes")).json());
    expect(after.notes.map((note) => note.title)).toEqual(["Kept", "Acme note 1", "Acme note 2"]);
    expect(after.notes[2]?.updatedAt).toBe("2023-11-14T22:13:22.000Z");
    const left = await api.admin.query(
      "SELECT (SELECT count(*) FROM mod_notes.import_chunk) + (SELECT count(*) FROM mod_notes.import_item) AS n",
    );
    expect(Number(left.rows[0]?.n)).toBe(0);
    // the audit line follows the commit that turns the import into done
    await Bun.sleep(300);
    const audit = await api.admin.query(
      "SELECT 1 FROM audit_log WHERE action = 'module.notes.import.applied'",
    );
    expect(audit.rowCount).toBe(1);
  });

  test("the same file again adds nothing, a deleted note stays deleted, new ones come in", async () => {
    const listed = Notes.parse(await (await call("GET", "/notes")).json());
    const gone = listed.notes.find((note) => note.title === "Acme note 2");
    expect((await call("DELETE", `/note?id=${gone?.id}`)).status).toBe(200);

    const id = await upload(
      "keep",
      zipSync({ "Keep/1.json": keep(1), "Keep/2.json": keep(2), "Keep/4.json": keep(4) }),
    );
    await call("POST", `/imports/start?id=${id}`);
    const ready = await settled(id, "ready");
    expect(ready).toMatchObject({ found: 3, known: 2, sample: ["Acme note 4"] });
    await call("POST", `/imports/apply?id=${id}`);
    expect(await settled(id, "done")).toMatchObject({ created: 1 });
    const titles = Notes.parse(await (await call("GET", "/notes")).json()).notes.map(
      (note) => note.title,
    );
    expect(titles.toSorted()).toEqual(["Acme note 1", "Acme note 4", "Kept"]);
  });

  test("the files of a note go into the artifact library and stay linked to it", async () => {
    const id = await upload(
      "keep",
      zipSync({
        "Keep/7.json": keep(7, { attachments: [{ filePath: "desk.png" }, { filePath: "no.png" }] }),
        "Keep/desk.png": strToU8("a picture of a desk"),
      }),
    );
    await call("POST", `/imports/start?id=${id}`);
    expect(await settled(id, "ready")).toMatchObject({ attachments: 2, lost: 1 });
    await call("POST", `/imports/apply?id=${id}`);
    expect(await settled(id, "done")).toMatchObject({ created: 1, attached: 1, unsaved: 0 });

    const listed = Notes.parse(await (await call("GET", "/notes")).json());
    const note = listed.notes.find((item) => item.title === "Acme note 7");
    const files = z
      .object({ attachments: z.array(z.object({ artifactId: z.string(), name: z.string() })) })
      .parse(await (await call("GET", `/note/attachments?id=${note?.id}`)).json()).attachments;
    expect(files.map((file) => file.name)).toEqual(["desk.png"]);
    const artifact = await fetch(`${api.base}/api/artifacts/${files[0]?.artifactId}`, {
      headers: { cookie },
    });
    expect(artifact.status).toBe(200);
    expect(await artifact.text()).toContain('"mime":"image/png"');
    const left = await api.admin.query("SELECT count(*) AS n FROM mod_notes.import_file");
    expect(Number(left.rows[0]?.n)).toBe(0);
  });

  test("a file that cannot be imported ends with its code, and an incomplete upload does not start", async () => {
    const chat = await upload(
      "telegram",
      strToU8(JSON.stringify({ type: "personal_chat", messages: [] })),
    );
    await call("POST", `/imports/start?id=${chat}`);
    await expect(settled(chat, "ready")).rejects.toThrow(/NOTES_IMPORT_WRONG_CHAT/);

    const hostile = await upload("keep", zipSync({ "../1.json": keep(1) }));
    await call("POST", `/imports/start?id=${hostile}`);
    await expect(settled(hostile, "ready")).rejects.toThrow(/NOTES_IMPORT_UNSAFE_ARCHIVE/);

    const made = Created.parse(
      await (
        await call("POST", "/imports", { source: "keep", fileName: "a.zip", bytes: 4_000_000 })
      ).json(),
    );
    const early = await call("POST", `/imports/start?id=${made.id}`);
    expect(early.status).toBe(422);
    expect(await early.json()).toEqual({ code: "NOTES_IMPORT_INCOMPLETE" });
    const wrongSize = await call("PUT", `/imports/chunk?id=${made.id}&n=0`, { data: "AAAA" });
    expect(wrongSize.status).toBe(422);
    const huge = await call("POST", "/imports", {
      source: "keep",
      fileName: "big.zip",
      bytes: 200 * 1024 * 1024,
    });
    expect(huge.status).toBe(413);
    expect((await call("DELETE", `/imports/one?id=${made.id}`)).status).toBe(200);
  });

  test("another user's import is not found", async () => {
    const id = await upload("keep", zipSync({ "Keep/9.json": keep(9) }));
    const manager = api.app.get(ModuleManager, { strict: false });
    const stranger = "0b9f0f2e-0000-7000-8000-0000000000ff";
    for (const [method, path] of [
      ["GET", "/imports/one"],
      ["POST", "/imports/start"],
      ["POST", "/imports/apply"],
      ["DELETE", "/imports/one"],
    ] as const) {
      const reply = await manager.handleHttp("notes", {
        method,
        path,
        query: { id },
        body: undefined,
        userId: stranger,
        locale: "ru",
        timeZone: "Europe/Moscow",
      });
      expect(reply?.status, path).toBe(404);
    }
  });
});
