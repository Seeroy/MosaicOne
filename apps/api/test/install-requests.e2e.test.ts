import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { createScopedClient, runAsSystem, totpCode, totpStep } from "@mosaic/core";
import { packModule } from "@mosaic/module-pack";
import { SIGNATURE_FILE } from "@mosaic/module-pack/signature";
import {
  createInstallRequest,
  publishInstallRequest,
  withdrawInstallRequest,
} from "@mosaic/module-runtime";
import { textOf } from "@mosaic/telegram/testing";
import { unzipSync, zipSync } from "fflate";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import {
  apiCall,
  type ApiHarness,
  codeInLink,
  json,
  OWNER_TELEGRAM_ID,
  postUpdate,
  signIn,
  startApi,
  until,
} from "./harness.ts";

// an install started by the agent or on the server waits for the administrator's yes, on the web or in Telegram

setDefaultTimeout(120_000);

const PING = new URL("../../../packages/module-runtime/test/fixtures/ping-module/", import.meta.url)
  .pathname;
const SAM = 720001;
const WEBHOOK = webhookSecret(Buffer.alloc(32).toString("base64"));

let api: ApiHarness;
let db: ReturnType<typeof createScopedClient>;
let owner = "";
let sam = "";
let adminId = "";

const call = apiCall(
  () => `${api.base}/api`,
  () => owner,
);

const Problem = z.object({ code: z.string() });
const Listed = z.object({
  requests: z.array(
    z.object({
      id: z.string(),
      source: z.string(),
      review: z.object({
        moduleId: z.string(),
        version: z.string(),
        installedVersion: z.string().nullable(),
        signature: z.string(),
        trust: z.string(),
        permissions: z.array(
          z.object({
            id: z.string(),
            items: z.array(z.string()),
            limit: z.number().nullable(),
            added: z.boolean(),
          }),
        ),
      }),
    }),
  ),
});
const Made = z.object({ botLink: z.string() });
const Keyboard = z.object({
  inline_keyboard: z.array(
    z.array(z.object({ text: z.string(), callback_data: z.string().optional() })),
  ),
});

let updateId = 9000;
const deliver = (update: Record<string, unknown>): Promise<Response> =>
  postUpdate(api, WEBHOOK, { update_id: (updateId += 1), ...update });
const person = (id: number | bigint) => ({ id: Number(id), is_bot: false, first_name: "Alex" });
const press = (from: number | bigint, data: string, messageId: number) =>
  deliver({
    callback_query: {
      id: `cb${updateId}`,
      chat_instance: "ci",
      from: person(from),
      data,
      message: {
        message_id: messageId,
        date: 0,
        chat: { id: Number(from), type: "private", first_name: "Alex" },
      },
    },
  });

async function join(telegramId: number): Promise<void> {
  const response = await call("POST", "/accounts/invites", {});
  const code = codeInLink((await json(response, Made)).botLink, "join_");
  const text = `/start join_${code}`;
  await deliver({
    message: {
      message_id: 1,
      date: Math.floor(Date.now() / 1000),
      chat: { id: telegramId, type: "private", first_name: "Sam" },
      from: person(telegramId),
      text,
      entities: [{ type: "bot_command", offset: 0, length: text.split(" ")[0]?.length ?? 0 }],
    },
  });
  await press(telegramId, `jn:y:${code}`, 7);
}

/** the ping package under another id, unsigned, asking for the network */
async function variant(version: string, hosts: string[]): Promise<Uint8Array> {
  const files = unzipSync((await packModule(PING)).archive);
  const manifest = z
    .record(z.string(), z.unknown())
    .parse(JSON.parse(new TextDecoder().decode(files["mosaic-module.json"])));
  files["mosaic-module.json"] = new TextEncoder().encode(
    JSON.stringify({
      ...manifest,
      id: "acme.asked",
      slug: "asked",
      name: { ru: "Спрошенный <b>Acme</b>", en: "Asked <b>Acme</b>" },
      version,
      author: { name: "Acme" },
      dependencies: {},
      permissions: { network: hosts, notify: true },
    }),
  );
  delete files[SIGNATURE_FILE];
  return zipSync(files);
}

/** what `bun run module install` does on the server */
async function askFromServer(archive: Uint8Array): Promise<string> {
  // the server's command works across accounts, as the CLI does
  const request = await runAsSystem(() =>
    createInstallRequest(db, { userId: adminId, source: "cli", archive }),
  );
  await publishInstallRequest(api.redisUrl, request.id);
  return request.id;
}

const stateOf = async (id: string) =>
  z
    .object({ state: z.string(), telegram_message_id: z.number().nullable() })
    .parse(
      (
        await api.admin.query(
          "SELECT state, telegram_message_id FROM module_install_request WHERE id = $1",
          [id],
        )
      ).rows[0],
    );

/** the question the bot sent about a request, once api has taken it up */
async function questionOf(
  id: string,
): Promise<{ messageId: number; text: string; data: string[] }> {
  await until(async () => (await stateOf(id)).telegram_message_id !== null, "the question");
  const messageId = (await stateOf(id)).telegram_message_id ?? 0;
  const sent = api.telegram
    .of("sendMessage")
    .find((item) => JSON.stringify(item.payload["reply_markup"] ?? {}).includes(id));
  const buttons = Keyboard.parse(sent?.payload["reply_markup"]).inline_keyboard.flat();
  return {
    messageId,
    text: String(sent?.payload["text"]),
    data: buttons.flatMap((button) => (button.callback_data ? [button.callback_data] : [])),
  };
}

const installed = async (): Promise<boolean> =>
  (await api.admin.query("SELECT 1 FROM module_package WHERE slug = 'asked'")).rowCount === 1;
const versionInstalled = async (): Promise<string | undefined> =>
  z
    .object({ version: z.string() })
    .optional()
    .parse(
      (await api.admin.query("SELECT version FROM module_package WHERE slug = 'asked'")).rows[0],
    )?.version;
const listed = async (cookie = owner) =>
  Listed.parse(await (await call("GET", "/modules/install-requests", undefined, cookie)).json())
    .requests;
const auditCount = async (table: string, action: string, result = "success"): Promise<number> =>
  Number(
    (
      await api.admin.query(
        `SELECT count(*)::int AS n FROM ${table} WHERE action = $1 AND result = $2`,
        [action, result],
      )
    ).rows[0]?.["n"],
  );
const edits = (): string[] =>
  api.telegram.of("editMessageText").map((item) => textOf(item.payload));

beforeAll(async () => {
  api = await startApi({ worker: true });
  db = createScopedClient(api.databaseUrl);
  owner = await signIn(api);
  adminId = String(
    (await api.admin.query(`SELECT id FROM "user" WHERE role = 'administrator'`)).rows[0]?.["id"],
  );
  expect((await call("PUT", "/accounts/registration", { mode: "invite" })).status).toBe(200);
  await join(SAM);
  sam = await signIn(api, { telegramId: BigInt(SAM) });
}, 240_000);

afterAll(async () => {
  await db?.$disconnect();
  await api?.stop();
}, 60_000);

describe("a request from the server", () => {
  let first = "";

  test("installs nothing, asks the administrator in Telegram with every right and is audited", async () => {
    const hosts = ["api.acme.test", "<x>.acme.test"];
    first = await askFromServer(await variant("1.0.0", hosts));
    const question = await questionOf(first);
    expect(await installed()).toBe(false);
    expect(question.text).toContain("Спрошенный &lt;b&gt;Acme&lt;/b&gt;");
    expect(question.text).toContain("api.acme.test");
    expect(question.text).toContain("&lt;x&gt;.acme.test");
    expect(question.text).toContain("Без подписи");
    expect(question.text).toContain("командой на сервере");
    expect(question.data).toEqual([`mi:y:${first}`, `mi:n:${first}`]);
    const sent = api.telegram.of("sendMessage").at(-1)?.payload;
    expect(sent?.["link_preview_options"]).toMatchObject({ is_disabled: true });

    const [waiting] = await listed();
    expect(waiting).toMatchObject({ id: first, source: "cli" });
    expect(waiting?.review.permissions.find((item) => item.id === "network")?.items).toEqual(hosts);
    expect(await auditCount("audit_log", "module.install-request")).toBe(1);
    expect(await auditCount("admin_audit_log", "module.install-request")).toBe(1);
  });

  test("an ordinary account can neither see nor answer it, on the web or in Telegram", async () => {
    for (const [method, path] of [
      ["GET", "/modules/install-requests"],
      ["POST", `/modules/install-requests/${first}/approve`],
      ["POST", `/modules/install-requests/${first}/decline`],
    ] as const) {
      const refused = await call(method, path, undefined, sam);
      expect(refused.status).toBe(403);
      expect((await json(refused, Problem)).code).toBe("ADMIN_REQUIRED");
    }
    const { messageId } = await questionOf(first);
    const before = edits().length;
    await press(SAM, `mi:y:${first}`, messageId);
    // the administrator's own press on another message is no answer either
    await press(OWNER_TELEGRAM_ID, `mi:y:${first}`, messageId + 1000);
    await Bun.sleep(300);
    expect(edits().length).toBe(before);
    expect((await stateOf(first)).state).toBe("pending");
    expect(await installed()).toBe(false);
  });

  test("the administrator installs it from Telegram once, and the web sees it gone", async () => {
    const { messageId } = await questionOf(first);
    await press(OWNER_TELEGRAM_ID, `mi:y:${first}`, messageId);
    await until(installed, "the install");
    await until(() => edits().at(-1)?.includes("установлен") === true, "the outcome");
    expect((await stateOf(first)).state).toBe("approved");
    expect(await listed()).toEqual([]);

    // the same button again, or the web after it, installs nothing more
    await press(OWNER_TELEGRAM_ID, `mi:y:${first}`, messageId);
    const again = await call("POST", `/modules/install-requests/${first}/approve`);
    expect(again.status).toBe(409);
    expect((await json(again, Problem)).code).toBe("MODULE_INSTALL_REQUEST_GONE");

    const trail = await api.admin.query(
      "SELECT source FROM audit_log WHERE action = 'module.install' AND result = 'success'",
    );
    expect(trail.rows.map((row) => row["source"])).toEqual(["telegram"]);
    expect(await auditCount("admin_audit_log", "module.install")).toBe(1);
  });

  test("an update marks the new right; approved on the web it closes the question in Telegram", async () => {
    const id = await askFromServer(await variant("1.1.0", ["api.acme.test", "new.acme.test"]));
    const { messageId } = await questionOf(id);
    const [waiting] = await listed();
    expect(waiting?.review.installedVersion).toBe("1.0.0");
    expect(waiting?.review.permissions.find((item) => item.id === "network")?.added).toBe(true);

    const approved = await call("POST", `/modules/install-requests/${id}/approve`);
    expect(approved.status).toBe(200);
    expect(await versionInstalled()).toBe("1.1.0");
    await until(
      () =>
        api.telegram
          .of("editMessageText")
          .some(
            (item) =>
              item.payload["message_id"] === messageId && textOf(item.payload).includes("1.1.0"),
          ),
      "the closed question",
    );
    // the interceptor writes the trail after the answer is sent
    await until(
      async () => (await auditCount("admin_audit_log", "module.install")) === 2,
      "the trail",
    );
  });

  test("a declined, an expired and a superseded request install nothing", async () => {
    const declined = await askFromServer(await variant("1.2.0", ["api.acme.test"]));
    await questionOf(declined);
    expect((await call("POST", `/modules/install-requests/${declined}/decline`)).status).toBe(204);
    const late = await call("POST", `/modules/install-requests/${declined}/approve`);
    expect((await json(late, Problem)).code).toBe("MODULE_INSTALL_REQUEST_GONE");
    await until(
      async () => (await auditCount("admin_audit_log", "module.install-decline")) === 1,
      "the decline in the trail",
    );

    const expired = await askFromServer(await variant("1.3.0", ["api.acme.test"]));
    const question = await questionOf(expired);
    await api.admin.query(
      "UPDATE module_install_request SET expires_at = now() - interval '1 minute' WHERE id = $1",
      [expired],
    );
    const stale = await call("POST", `/modules/install-requests/${expired}/approve`);
    expect((await json(stale, Problem)).code).toBe("MODULE_INSTALL_REQUEST_GONE");
    await press(OWNER_TELEGRAM_ID, `mi:y:${expired}`, question.messageId);
    await until(() => edits().at(-1)?.includes("устарел") === true, "the expired answer");

    const older = await askFromServer(await variant("1.4.0", ["api.acme.test"]));
    await questionOf(older);
    const newer = await askFromServer(await variant("1.5.0", ["api.acme.test"]));
    await questionOf(newer);
    expect((await stateOf(older)).state).toBe("superseded");
    await until(() => edits().some((text) => text.includes("сборка новее")), "superseded");
    expect((await listed()).map((item) => item.id)).toEqual([newer]);
    expect(await runAsSystem(() => withdrawInstallRequest(db, adminId, newer))).toBe(true);
    await publishInstallRequest(api.redisUrl, newer);
    await until(() => edits().some((text) => text.includes("отозвал")), "withdrawn");
    expect(await versionInstalled()).toBe("1.1.0");
  });

  test("a broken file is refused before anyone is asked", async () => {
    await expect(
      runAsSystem(() =>
        createInstallRequest(db, {
          userId: adminId,
          source: "cli",
          archive: new Uint8Array([1, 2, 3]),
        }),
      ),
    ).rejects.toThrow();
  });
});

describe("with a second factor", () => {
  test("Telegram can only decline, installing takes the web with a fresh code", async () => {
    const setup = z
      .object({ secret: z.string() })
      .parse(await (await call("POST", "/security/totp/setup")).json());
    const code = totpCode(setup.secret, totpStep(new Date()));
    expect((await call("POST", "/security/totp/enable", { code })).status).toBe(200);
    const plain = await signIn(api);

    const id = await askFromServer(await variant("2.0.0", ["api.acme.test"]));
    const question = await questionOf(id);
    expect(question.data).toEqual([`mi:n:${id}`]);
    expect(question.text).toContain("второй фактор");

    // a crafted yes does not install
    await press(OWNER_TELEGRAM_ID, `mi:y:${id}`, question.messageId);
    await until(
      () => api.telegram.messages().at(-1)?.payload["text"] !== question.text,
      "the hint",
    );
    expect(String(api.telegram.messages().at(-1)?.payload["text"])).toContain("только в вебе");
    expect((await stateOf(id)).state).toBe("pending");

    const noCode = await call("POST", `/modules/install-requests/${id}/approve`, undefined, plain);
    expect(noCode.status).toBe(403);
    expect((await json(noCode, Problem)).code).toBe("STEP_UP_REQUIRED");
    expect(await versionInstalled()).toBe("1.1.0");

    const approved = await call("POST", `/modules/install-requests/${id}/approve`);
    expect(approved.status).toBe(200);
    expect(await versionInstalled()).toBe("2.0.0");
  });
});
