import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { totpCode, totpStep } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { unzipSync } from "fflate";
import { z } from "zod";
import { type ApiHarness, startApi, signIn } from "./harness.ts";

let api: ApiHarness;
let cookie = "";
let userId = "";

const Export = z.object({ id: z.string(), status: z.string() });
const Deleted = z.object({ deleted: z.record(z.string(), z.number()) });

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  expect(
    await api.installModule(
      new URL("../../../modules/notes/", import.meta.url).pathname,
      "builtin",
    ),
  ).toBe("active");
  for (const [name, trust] of [
    ["draft-module", "trusted"],
    ["draft-isolated-module", "isolated"],
  ] as const) {
    const folder = new URL(`./fixtures/${name}/`, import.meta.url).pathname;
    expect(await api.installModule(folder, trust)).toBe("active");
  }
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  await api.admin.query(
    "INSERT INTO mod_notes.note (user_id, title, body) VALUES ($1, 'Shelf', 'Measure twice')",
    [userId],
  );
  await api.admin.query(
    "INSERT INTO module_kv (user_id, module_slug, key, value, updated_at) VALUES ($1, 'notes', 'pinned', '[]', now()), ($1, 'tasks', 'view', '\"board\"', now())",
    [userId],
  );
  await api.admin.query(
    'INSERT INTO home_setting (user_id, data, updated_at) VALUES ($1, \'{"version":2,"wide":null,"phone":null,"own":[]}\', now())',
    [userId],
  );
  await api.admin.query(
    `INSERT INTO agent_ask (user_id, kind, key, module_slug, title, payload, expires_at)
     VALUES ($1, 'follow_up', 'notes:seed', 'notes', 'Paint the shelf?', '{}', now())`,
    [userId],
  );
  await api.admin.query(
    "INSERT INTO theme (user_id, name, tokens, updated_at) VALUES ($1, 'Acme', '{}', now())",
    [userId],
  );
  await api.admin.query(
    "INSERT INTO module_secret (module_slug, name, sealed, updated_at) VALUES ('notes', 'apiKey', 'sealed', now())",
  );
  await api.admin.query(
    "INSERT INTO module_setting (module_slug, key, value, updated_at) VALUES ('notes', 'limit', '5', now())",
  );
  const draft = join(api.dataDir, "studio", userId, "plants/node_modules/draft/src/backend");
  await mkdir(draft, { recursive: true });
  await Bun.write(join(draft, "index.ts"), "export const acme = 1;");
  const conversation = await api.admin.query(
    "INSERT INTO conversation (user_id, kind, title, updated_at) VALUES ($1, 'chat', 'Plans', now()) RETURNING id",
    [userId],
  );
  await api.admin.query(
    "INSERT INTO message (user_id, conversation_id, role, channel, text) VALUES ($1, $2, 'user', 'web', 'buy paint')",
    [userId, conversation.rows[0]?.id],
  );
  await api.admin.query(
    "INSERT INTO project (user_id, title, instruction, memory_path, updated_at) VALUES ($1, 'Office', 'Count twice', 'projects/office.md', now())",
    [userId],
  );
  const memory = await api.admin.query(
    `INSERT INTO artifact (user_id, kind, title, mime, source, memory_path, search_text, current_n, updated_at)
     VALUES ($1, 'document', 'about-me.md', 'text/markdown', 'owner', 'about-me.md', E'about-me.md\nLives in Acme City', 1, now())
     RETURNING id`,
    [userId],
  );
  await api.admin.query(
    `INSERT INTO artifact_version (user_id, artifact_id, n, storage_key, size, sha256, text_content, created_by)
     VALUES ($1, $2, 1, 'inline/seed', 18, 'seed', 'Lives in Acme City', 'owner')`,
    [userId, memory.rows[0]?.id],
  );
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const call = (path: string, body?: unknown): Promise<Response> =>
  fetch(`${api.base}/api${path}`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });

async function openStepUp(): Promise<void> {
  const setup = z
    .object({ secret: z.string() })
    .parse(await (await call("/security/totp/setup")).json());
  const enabled = await call("/security/totp/enable", {
    code: totpCode(setup.secret, totpStep(new Date())),
  });
  expect(enabled.status).toBe(200);
}

async function settled(id: string, wanted?: string): Promise<z.output<typeof Export>> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const response = await fetch(`${api.base}/api/data/exports`, { headers: { cookie } });
    const found = z
      .object({ exports: z.array(Export) })
      .parse(await response.json())
      .exports.find((item) => item.id === id);
    if (found && (wanted ? found.status === wanted : !["queued", "running"].includes(found.status)))
      return found;
    await Bun.sleep(150);
  }
  throw new Error("the export did not settle");
}

describe("export and deletion", () => {
  test("with the second factor on both are refused until a code opens them", async () => {
    await openStepUp();
    await api.admin.query("UPDATE session SET step_up_until = NULL");
    expect((await call("/data/export")).status).toBe(403);
    expect((await call("/data/delete", { scope: "all", confirm: "delete" })).status).toBe(403);
    await api.admin.query("UPDATE session SET step_up_until = now() + interval '10 minutes'");
  });

  test("the export is built by the worker, downloaded for a day, and both steps are logged", async () => {
    const manager = api.app.get(ModuleManager, { strict: false });
    for (let attempt = 0; attempt < 120 && !manager.contribution("draftiso"); attempt += 1) {
      await Bun.sleep(250);
    }
    await manager.callTool(
      "draftbox.plan",
      { title: "Dentist", start: "2030-01-05T10:00", end: "2030-01-05T11:00" },
      { userId, locale: "ru", timeZone: "Europe/Moscow" },
    );
    // one module that cannot give its export must show in the archive, not vanish from it
    await api.admin.query(
      "INSERT INTO module_kv (user_id, module_slug, key, value, updated_at) VALUES ($1, 'draftiso', 'export:fail', 'true', now())",
      [userId],
    );

    const queued = await call("/data/export");
    expect(queued.status).toBe(202);
    const { id } = Export.parse(await queued.json());

    expect((await settled(id)).status).toBe("ready");
    const answer = await call(`/data/exports/${id}/download`);
    expect(answer.status).toBe(200);
    expect(answer.headers.get("content-disposition")).toContain("mosaicone-export-");
    const files = unzipSync(new Uint8Array(await answer.arrayBuffer()));
    const names = Object.keys(files);
    expect(names.some((name) => name.startsWith("conversations/Plans-"))).toBe(true);
    expect(new TextDecoder().decode(files["memory/about-me.md"])).toBe("Lives in Acme City");
    expect(new TextDecoder().decode(files["modules/notes/note.json"])).toContain("Measure twice");
    expect(new TextDecoder().decode(files["projects.json"])).toContain("Count twice");
    const read = (name: string): string => new TextDecoder().decode(files[name]);
    const calendar = names.find((name) => /^calendar\/.+\.ics$/.test(name)) ?? "";
    expect(read(calendar)).toContain("SUMMARY:Dentist");
    expect(read("calendar/calendar.json")).toContain("Dentist");
    expect(read("settings.json")).toContain('"home"');
    expect(read("modules/draftbox/export.json")).toContain('"notes": 0');
    expect(names).toContain("modules/draftbox/files/notes/kept.md");
    expect(read("modules/draftbox/calendar.ics")).toContain("BEGIN:VTODO");
    expect(read("modules/draftiso/export-error.txt")).toContain("the index is broken");
    expect(read("module-drafts/plants/src/backend/index.ts")).toBe("export const acme = 1;");
    // no keys or secrets travel in the file
    expect(names.join()).not.toMatch(/secret|token/i);

    // the day is over: the link is gone
    await api.admin.query(
      "UPDATE data_export SET expires_at = now() - interval '1 minute' WHERE id = $1",
      [id],
    );
    expect((await call(`/data/exports/${id}/download`)).status).toBe(404);
    expect((await settled(id, "expired")).status).toBe("expired");

    await Bun.sleep(300);
    const logged = await api.admin.query(
      "SELECT action FROM audit_log WHERE action LIKE 'data.export%' AND result = 'success' ORDER BY action",
    );
    expect(logged.rows.map((row) => row.action)).toEqual(["data.export", "data.export.download"]);
  }, 30_000);

  test("a word to confirm is required; a module's data goes alone, then everything", async () => {
    expect((await call("/data/delete", { scope: "all", confirm: "maybe" })).status).toBe(400);
    expect((await call("/data/delete", { scope: "module", confirm: "delete" })).status).toBe(400);

    const module = Deleted.parse(
      await (
        await call("/data/delete", { scope: "module", module: "notes", confirm: "удалить" })
      ).json(),
    );
    expect(module.deleted["notes.note"]).toBe(1);
    expect(module.deleted["module_kv"]).toBe(1);
    expect(module.deleted["agent_ask"]).toBe(1);
    expect((await api.admin.query("SELECT count(*) FROM module_secret")).rows[0]?.count).toBe("1");
    expect((await api.admin.query("SELECT count(*) FROM conversation")).rows[0]?.count).toBe("1");

    const all = Deleted.parse(
      await (await call("/data/delete", { scope: "all", confirm: "delete" })).json(),
    );
    expect(all.deleted["conversation"]).toBe(1);
    expect(all.deleted["home_setting"]).toBe(1);
    expect(all.deleted["module_secret"]).toBe(1);
    expect(all.deleted["module_source"]).toBe(1);
    expect(all.deleted["module_kv"]).toBeGreaterThan(0);
    expect((await api.admin.query("SELECT count(*) FROM module_setting")).rows[0]?.count).toBe("1");
    for (const table of [
      "module_kv",
      "module_secret",
      "calendar_event",
      "calendar",
      "agent_ask",
      "theme",
    ])
      expect((await api.admin.query(`SELECT count(*) FROM ${table}`)).rows[0]?.count).toBe("0");
    expect((await api.admin.query("SELECT count(*) FROM message")).rows[0]?.count).toBe("0");
    expect(
      (await api.admin.query("SELECT count(*) FROM artifact WHERE memory_path IS NOT NULL")).rows[0]
        ?.count,
    ).toBe("0");
    // the audit entry is written just after the answer
    await Bun.sleep(400);
    // the account stays and the delete itself is on record
    expect((await api.admin.query('SELECT count(*) FROM "user"')).rows[0]?.count).toBe("1");
    expect(
      (
        await api.admin.query(
          "SELECT count(*) FROM audit_log WHERE action = 'data.delete' AND result = 'success'",
        )
      ).rows[0]?.count,
    ).toBe("2");
  });
});
