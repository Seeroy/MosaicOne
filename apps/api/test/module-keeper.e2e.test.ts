import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { type ApiHarness, startApi, signIn, wait } from "./harness.ts";

setDefaultTimeout(60_000);

const fixture = (name: string): string => new URL(`./fixtures/${name}/`, import.meta.url).pathname;

let api: ApiHarness;
let manager: ModuleManager;
let cookie = "";
let userId = "";

const Entry = z.object({ value: z.string(), revision: z.string() }).nullable();
const Linked = z.object({ revision: z.string() });
const Token = z.object({ entry: Entry, names: z.array(z.string()) });
const Written = z.object({ entry: Entry });
const Files = z.object({
  files: z
    .array(z.object({ id: z.string(), name: z.string(), current: z.boolean(), path: z.string() }))
    .nullable(),
});
const Proposed = z.object({ draftId: z.string() });

const call = (method: string, path: string, body?: unknown): Promise<Response> =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

const owner = () => ({ userId, locale: "ru", timeZone: "Europe/Moscow" });
const tool = (name: string, input: unknown, talk: { triggerMessageId?: string } = {}) =>
  manager.callTool(name, input, { ...owner(), ...talk });

const column = async (sql: string, values: unknown[] = []): Promise<unknown> =>
  Object.values((await api.admin.query(sql, values)).rows[0] ?? {})[0];

async function upload(name: string, text: string): Promise<{ id: string; size: number }> {
  const response = await call("POST", "/attachments", {
    fileName: name,
    mime: "text/plain",
    contentBase64: Buffer.from(text).toString("base64"),
  });
  expect(response.status).toBe(201);
  const { id, size } = z.object({ id: z.string(), size: z.number() }).parse(await response.json());
  return { id, size };
}

/** a chat with one message of the owner that carries these files; its id is what a run answers */
async function messageWith(files: Array<{ id: string; name: string; size: number }>) {
  const conversationId = await column(
    "INSERT INTO conversation (user_id, kind, updated_at) VALUES ($1, 'chat', now()) RETURNING id",
    [userId],
  );
  const parts = files.map((file) => ({
    type: "attachment",
    artifactId: file.id,
    name: file.name,
    mime: "text/plain",
    size: file.size,
    class: "text",
  }));
  return String(
    await column(
      "INSERT INTO message (user_id, conversation_id, role, channel, text, parts) VALUES ($1, $2, 'user', 'web', 'here', $3) RETURNING id",
      [userId, conversationId, JSON.stringify(parts)],
    ),
  );
}

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  userId = String(await column('SELECT id FROM "user" LIMIT 1'));
  expect(await api.installModule(fixture("keeper-module"), "trusted")).toBe("active");
  expect(await api.installModule(fixture("keeper-isolated-module"), "isolated")).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
  await wait(
    async () => (manager.contribution("keeperiso") ? true : undefined),
    "the isolated module in the api",
  );
}, 240_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

describe.each(["keeper", "keeperiso"])("the vault of %s", (slug) => {
  test("stores a secret sealed, and the audit names it without its value", async () => {
    await tool(`${slug}.link`, { token: "rt-first" });
    const read = Token.parse(await tool(`${slug}.token`, {}));
    expect(read.entry?.value).toBe("rt-first");
    expect(read.names).toEqual(["account.token"]);
    const sealed = await column("SELECT sealed FROM module_vault WHERE module_slug = $1", [slug]);
    expect(String(sealed)).toStartWith("v2.");
    expect(String(sealed)).not.toContain("rt-first");
    await Bun.sleep(200);
    const logged = await api.admin.query("SELECT * FROM audit_log WHERE action = $1", [
      `module.${slug}.vault.set`,
    ]);
    expect(logged.rowCount).toBe(1);
    expect(JSON.stringify(logged.rows)).not.toContain("rt-first");
  });

  test("many callers renew a rotating token once", async () => {
    const { revision } = Linked.parse(await tool(`${slug}.link`, { token: "rt" }));
    const answers = await Promise.all(
      Array.from({ length: 5 }, () => tool(`${slug}.rotate`, { revision })),
    );
    expect(answers.map((answer) => Written.parse(answer).entry?.value)).toEqual(
      Array.from({ length: 5 }, () => "rt+"),
    );
    expect(
      await column(
        "SELECT count(*) FROM module_kv WHERE module_slug = $1 AND key LIKE 'renewal:%'",
        [slug],
      ),
    ).toBe("1");
  });

  test("a failed renewal frees the secret, a stale revision writes nothing", async () => {
    const { revision } = Linked.parse(await tool(`${slug}.link`, { token: "keep" }));
    await expect(tool(`${slug}.rotate`, { revision, fail: true })).rejects.toThrow(
      "the service is down",
    );
    const after = Written.parse(await tool(`${slug}.rotate`, { revision }));
    expect(after.entry?.value).toBe("keep+");
    const stale = Written.parse(await tool(`${slug}.replace`, { revision, token: "late" }));
    expect(stale.entry).toBeNull();
    expect(await tool(`${slug}.unlink`, {})).toEqual({ gone: true });
    expect(Written.parse(await tool(`${slug}.rotate`, { revision })).entry).toBeNull();
  });
});

describe("chat attachments", () => {
  test("a tool outside a chat sees none", async () => {
    expect(Files.parse(await tool("keeper.files", {})).files).toBeNull();
  });

  test("a draft keeps the photo of its talk and reads it when confirmed", async () => {
    const photo = await upload("receipt.txt", "total 42");
    const elsewhere = await upload("other.txt", "private");
    const messageId = await messageWith([{ ...photo, name: "receipt.txt" }]);
    await messageWith([{ ...elsewhere, name: "other.txt" }]);
    const talk = { triggerMessageId: messageId };

    const listed = Files.parse(await tool("keeper.files", {}, talk)).files;
    expect(listed).toEqual([
      {
        id: photo.id,
        name: "receipt.txt",
        current: true,
        path: `/api/artifacts/${photo.id}/download`,
      },
    ]);
    // a file of another talk and an unknown id are refused, and nothing is readable before it is kept
    await expect(
      tool("keeper.propose", { title: "x", photoId: elsewhere.id }, talk),
    ).rejects.toThrow("has no attachment");
    expect(await tool("keeper.photo", { id: photo.id })).toBeNull();

    const { draftId } = Proposed.parse(
      await tool("keeper.propose", { title: "Fuel", photoId: photo.id }, talk),
    );
    const card = await (await call("GET", "/drafts")).text();
    expect(card).toContain("receipt.txt");
    const decided = await call("POST", `/drafts/${draftId}/decision`, { approve: true });
    expect(await decided.json()).toMatchObject({ status: "saved" });
    expect(await column("SELECT photo_bytes FROM mod_keeper.receipt")).toBe(8);

    // the other module never got the right, even knowing the id
    expect(await tool("keeperiso.photo", { id: photo.id }).catch(() => "refused")).toBe("refused");
    expect(await tool("keeper.photo", { id: photo.id })).toEqual({
      name: "receipt.txt",
      text: "total 42",
    });
    expect(await tool("keeper.drop", { id: photo.id })).toEqual({ released: true });
    expect(await tool("keeper.photo", { id: photo.id })).toBeNull();
  });

  test("an isolated module needs the owner's grant on top of the manifest", async () => {
    const photo = await upload("bill.txt", "bill");
    const talk = { triggerMessageId: await messageWith([{ ...photo, name: "bill.txt" }]) };
    await expect(tool("keeperiso.files", {}, talk)).rejects.toThrow("owner's permission");
    const granted = await call("PUT", "/modules/packages/keeperiso/grants/attachments");
    expect(granted.status).toBe(200);
    expect(Files.parse(await tool("keeperiso.files", {}, talk)).files).toHaveLength(1);
    await tool("keeperiso.propose", { title: "Bill", photoId: photo.id }, talk);
    expect(await tool("keeperiso.photo", { id: photo.id })).toMatchObject({ text: "bill" });
  });
});
