import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import { MemoryFolder } from "@mosaic/artifacts";
import { createScopedClient, runAsUser } from "@mosaic/core";
import { MIGRATIONS } from "@mosaic/db/testing";
import { createTestDatabase, type TestDatabase } from "@mosaic/sdk/testing";
import { Pool } from "pg";

// the move of memory into artifacts (ADR-0029) on a database that is already full

const MOVE = "20261203190000_memory_artifacts";

let database: TestDatabase;
let admin: Pool;
let prisma: ReturnType<typeof createScopedClient>;
let userId = "";
const ids: Record<string, string> = {};

const apply = async (name: string): Promise<void> => {
  await admin.query(await readFile(`${MIGRATIONS}${name}/migration.sql`, "utf8"));
};

async function oldFile(
  path: string,
  versions: ReadonlyArray<readonly [string, string]>,
  options: { content?: string; always?: boolean; deleted?: boolean } = {},
): Promise<string[]> {
  const content = options.content ?? versions.at(-1)?.[0] ?? "";
  const file = await admin.query<{ id: string }>(
    `INSERT INTO memory_file (user_id, path, content, always_in_context, deleted_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, now()) RETURNING id`,
    [userId, path, content, options.always ?? false, options.deleted ? new Date() : null],
  );
  const fileId = file.rows[0]?.id ?? "";
  ids[path] = fileId;
  const made: string[] = [];
  for (const [text, source] of versions) {
    const row = await admin.query<{ id: string }>(
      `INSERT INTO memory_file_version (user_id, file_id, content, source) VALUES ($1, $2, $3, $4) RETURNING id`,
      [userId, fileId, text, source],
    );
    made.push(row.rows[0]?.id ?? "");
  }
  return made;
}

let aboutVersions: string[] = [];

beforeAll(async () => {
  database = await createTestDatabase();
  admin = new Pool({ connectionString: database.url });
  const all = (await readdir(MIGRATIONS, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .toSorted();
  for (const name of all.filter((entry) => entry < MOVE)) await apply(name);

  const user = await admin.query<{ id: string }>(
    `INSERT INTO "user" (telegram_id, updated_at) VALUES (424242, now()) RETURNING id`,
  );
  userId = user.rows[0]?.id ?? "";
  aboutVersions = await oldFile(
    "about-me.md",
    [
      ["# Me\nAlex lives in Acme City", "agent:run:one"],
      ["# Me\nАлекс живёт в Acme Town 🏡", "owner"],
    ],
    { always: true },
  );
  await oldFile("modules/hub.md", [["- Oat milk", "module:hub"]]);
  await oldFile("gone.md", [["was here", "owner"]], { deleted: true });
  // texts that no version holds must not be lost either
  await oldFile("bare.md", [], { content: "no history" });
  await oldFile("drifted.md", [["old text", "owner"]], { content: "newer text" });
  await oldFile("empty.md", [["", "owner"]]);
  // an artifact that is already in the library stays as it was
  await admin.query(
    `INSERT INTO artifact (user_id, kind, title, mime, source, updated_at)
     VALUES ($1, 'document', 'Plan', 'text/markdown', 'owner', now())`,
    [userId],
  );

  for (const name of all.filter((entry) => entry >= MOVE)) await apply(name);
  prisma = createScopedClient(database.url);
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await admin?.end();
  await database?.stop();
}, 60_000);

const asOwner = <T>(work: () => Promise<T>): Promise<T> =>
  runAsUser(userId, { type: "system" }, work);

describe("memory moved into artifacts", () => {
  test("every live file keeps its text, its flag and the first line", async () => {
    await asOwner(async () => {
      const memory = new MemoryFolder(prisma);
      expect((await memory.list()).map((file) => file.path)).toEqual([
        "about-me.md",
        "bare.md",
        "drifted.md",
        "empty.md",
        "modules/hub.md",
      ]);
      expect(await memory.read("about-me.md")).toEqual({
        path: "about-me.md",
        content: "# Me\nАлекс живёт в Acme Town 🏡",
        alwaysInContext: true,
      });
      expect((await memory.read("bare.md"))?.content).toBe("no history");
      expect((await memory.read("drifted.md"))?.content).toBe("newer text");
      expect((await memory.read("empty.md"))?.content).toBe("");
      expect(await memory.read("gone.md")).toBeNull();
      expect((await memory.search("acme town"))[0]?.path).toBe("about-me.md");
    });
  });

  test("the history keeps its order, authors and ids, so an old undo still works", async () => {
    await asOwner(async () => {
      const memory = new MemoryFolder(prisma);
      const history = await memory.history("about-me.md", 30);
      expect(history?.versions.map((version) => [version.id, version.source])).toEqual([
        [aboutVersions[1] ?? "", "owner"],
        [aboutVersions[0] ?? "", "agent:run:one"],
      ]);
      expect((await memory.history("drifted.md", 30))?.versions.map((v) => v.content)).toEqual([
        "newer text",
        "old text",
      ]);
      await memory.restore("about-me.md", aboutVersions[0] ?? "");
      expect((await memory.read("about-me.md"))?.content).toBe("# Me\nAlex lives in Acme City");
    });
  });

  test("a deleted file is revived with its history, and the ids of the files are kept", async () => {
    await asOwner(async () => {
      const memory = new MemoryFolder(prisma);
      expect((await memory.write("gone.md", "back", { source: "owner" })).created).toBe(true);
      expect((await memory.history("gone.md", 30))?.versions.map((v) => v.content)).toEqual([
        "back",
        "was here",
      ]);
    });
    const rows = await admin.query<{ id: string; source: string }>(
      "SELECT id, source FROM artifact WHERE memory_path IN ('gone.md', 'modules/hub.md') ORDER BY memory_path",
    );
    expect(rows.rows).toEqual([
      { id: ids["gone.md"] ?? "", source: "owner" },
      { id: ids["modules/hub.md"] ?? "", source: "module" },
    ]);
  });

  test("sizes and hashes describe the bytes, and the old tables are gone", async () => {
    const wrong = await admin.query(
      `SELECT v.id FROM artifact_version v JOIN artifact a ON a.id = v.artifact_id
       WHERE a.memory_path IS NOT NULL AND (v.size <> octet_length(convert_to(v.text_content, 'UTF8'))
         OR v.sha256 <> encode(sha256(convert_to(v.text_content, 'UTF8')), 'hex'))`,
    );
    expect(wrong.rows).toEqual([]);
    const tables = await admin.query(
      "SELECT table_name FROM information_schema.tables WHERE table_name LIKE 'memory_file%'",
    );
    expect(tables.rows).toEqual([]);
    const library = await admin.query("SELECT title FROM artifact WHERE memory_path IS NULL");
    expect(library.rows).toEqual([{ title: "Plan" }]);
  });
});
