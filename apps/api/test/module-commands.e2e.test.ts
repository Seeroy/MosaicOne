import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from "bun:test";
import { DEFAULT_RIGHTS, type Database, PRISMA, totpCode, totpStep } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { textOf } from "@mosaic/telegram/testing";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import {
  type ApiHarness,
  OWNER_TELEGRAM_ID,
  postUpdate,
  signIn,
  startApi,
  until,
} from "./harness.ts";
import { addUser } from "./isolation/seed.ts";

setDefaultTimeout(60_000);

const WEBHOOK = webhookSecret(Buffer.alloc(32).toString("base64"));
const SECRET = "Quokka ledger";

let api: ApiHarness;
let prisma: Database;
let manager: ModuleManager;
let cookie = "";
let ownerId = "";
let sam: { userId: string; cookie: string };

const Commands = z.object({
  commands: z.array(z.object({ command: z.string(), module: z.object({ slug: z.string() }) })),
});
const Draft = z.object({ id: z.uuid(), status: z.string(), destructive: z.boolean() });
const Result = z.discriminatedUnion("outcome", [
  z.object({ outcome: z.literal("unknown") }),
  z.object({ outcome: z.literal("reply"), text: z.string() }),
  z.object({ outcome: z.literal("done"), draft: Draft.nullable() }),
  z.object({ outcome: z.literal("confirm"), draft: Draft }),
]);
const Problem = z.object({ code: z.string() });

const request = (
  headers: Record<string, string>,
  method: string,
  path: string,
  body?: unknown,
): Promise<Response> =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: { ...headers, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
const as = (who: string, method: string, path: string, body?: unknown) =>
  request({ cookie: who }, method, path, body);

const listed = async (who: string): Promise<string[]> =>
  Commands.parse(await (await as(who, "GET", "/module-commands")).json()).commands.map(
    (item) => item.command,
  );
const run = async (who: string, command: string, args = "") =>
  Result.parse(await (await as(who, "POST", "/module-commands", { command, args })).json());
const refusal = async (who: string, command: string, args = ""): Promise<string> => {
  const answer = await as(who, "POST", "/module-commands", { command, args });
  return `${answer.status} ${Problem.parse(await answer.json()).code}`;
};
const kept = async (userId: string, key: string): Promise<number> =>
  Number(
    (
      await api.admin.query(
        "SELECT count(*)::int AS n FROM module_kv WHERE module_slug = 'draftbox' AND user_id = $1 AND key = $2",
        [userId, key],
      )
    ).rows[0]?.n,
  );

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  prisma = api.app.get(PRISMA);
  expect(
    await api.installModule(
      new URL("../../../modules/tasks/", import.meta.url).pathname,
      "builtin",
    ),
  ).toBe("active");
  expect(
    await api.installModule(
      new URL("./fixtures/draft-module/", import.meta.url).pathname,
      "trusted",
    ),
  ).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
  ownerId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  // the least rights: built-in packages only, so the trusted one is not Sam's
  sam = await addUser(prisma, 515151n, DEFAULT_RIGHTS);
}, 240_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

beforeEach(async () => {
  await api.resetLimits();
});

const journal = async () =>
  (
    await api.admin.query(
      "SELECT resource_name, module_id, result, row_to_json(a)::text AS whole FROM audit_log a WHERE action = 'module.command.run' AND resource_name = '/draftbox_pin'",
    )
  ).rows;

describe("the commands of modules in the web", () => {
  test("the list holds those of the modules the account sees, and needs a session", async () => {
    expect(await listed(cookie)).toEqual([
      "draftbox_say",
      "draftbox_pin",
      "draftbox_wipe",
      "draftbox_borrow",
      "draftbox_boom",
      "focus",
    ]);
    expect(await listed(sam.cookie)).toEqual(["focus"]);
    expect((await request({}, "GET", "/module-commands")).status).toBe(401);
    expect(
      (await request({}, "POST", "/module-commands", { command: "focus", args: "" })).status,
    ).toBe(401);
  });

  test("a reply comes back as words", async () => {
    expect(await run(cookie, "draftbox_say", "hello")).toEqual({
      outcome: "reply",
      text: "hello ()",
    });
  });

  test("a reversible write runs at once, can be undone and is journaled without its words", async () => {
    const done = await run(cookie, "draftbox_pin", SECRET);
    if (done.outcome !== "done" || !done.draft) throw new Error(JSON.stringify(done));
    expect(done.draft.status).toBe("saved");
    expect(await kept(ownerId, `pin:${SECRET}`)).toBe(1);
    // another account cannot take it back
    expect((await as(sam.cookie, "POST", `/drafts/${done.draft.id}/undo`)).status).toBe(404);
    expect((await as(cookie, "POST", `/drafts/${done.draft.id}/undo`)).status).toBe(200);
    expect(await kept(ownerId, `pin:${SECRET}`)).toBe(0);

    await until(async () => (await journal()).length === 1, "the audit entry");
    const [entry] = await journal();
    expect(entry).toMatchObject({ module_id: "draftbox", result: "success" });
    expect(entry?.whole).not.toContain(SECRET);
  });

  test("a deletion waits for a card, and only its owner decides it", async () => {
    await manager.callTool(
      "draftbox.pin",
      { text: "stay" },
      { userId: ownerId, locale: "ru", timeZone: "Europe/Moscow" },
    );
    const asked = await run(cookie, "draftbox_wipe", "stay");
    if (asked.outcome !== "confirm") throw new Error(JSON.stringify(asked));
    expect(asked.draft).toMatchObject({ status: "pending", destructive: true });
    expect(
      (await as(sam.cookie, "POST", `/drafts/${asked.draft.id}/decision`, { approve: true }))
        .status,
    ).toBe(404);
    const no = await as(cookie, "POST", `/drafts/${asked.draft.id}/decision`, { approve: false });
    expect(no.status).toBe(200);
  });

  test("a refusal names its reason", async () => {
    expect(await refusal(cookie, "draftbox_boom")).toBe("409 MODULE_ACTION_FAILED");
    // a command runs only the tools of its own module
    expect(await refusal(cookie, "draftbox_borrow", "stolen")).toBe("403 FORBIDDEN");
    expect(await run(cookie, "nothing_here")).toEqual({ outcome: "unknown" });
    // what the core keeps is never offered to a module
    expect(await run(cookie, "note", "words")).toEqual({ outcome: "unknown" });
    expect(await refusal(cookie, "focus", "a".repeat(2001))).toBe("400 VALIDATION_FAILED");
  });

  test("a hidden package neither runs nor shows anything", async () => {
    expect(await refusal(sam.cookie, "draftbox_say", "hello")).toBe("403 MODULE_NOT_ALLOWED");
    expect(await refusal(sam.cookie, "draftbox_pin", "mine")).toBe("403 MODULE_NOT_ALLOWED");
    expect(await kept(sam.userId, "pin:mine")).toBe(0);

    expect((await as(sam.cookie, "PUT", "/modules/mine/tasks", { on: false })).status).toBe(200);
    expect(await listed(sam.cookie)).toEqual([]);
    expect(await refusal(sam.cookie, "focus")).toBe("403 MODULE_SWITCHED_OFF");
    expect((await as(sam.cookie, "PUT", "/modules/mine/tasks", { on: true })).status).toBe(200);
  });

  test("a command works on the account of the session, whatever the words name", async () => {
    await manager.callTool(
      "tasks.create",
      { title: SECRET },
      { userId: ownerId, locale: "ru", timeZone: "Europe/Moscow" },
    );
    const theirs = await run(sam.cookie, "focus", `25 ${SECRET}`);
    // the task is not found, so the words come back and nothing of the first account with them
    expect(theirs.outcome).toBe("reply");
    const mine = await run(sam.cookie, "focus", "25");
    if (mine.outcome !== "done" || !mine.draft) throw new Error(JSON.stringify(mine));
    const sessions = await api.admin.query("SELECT user_id, task_id FROM mod_tasks.focus_session");
    expect(sessions.rows).toEqual([{ user_id: sam.userId, task_id: null }]);
    expect((await as(cookie, "POST", `/drafts/${mine.draft.id}/undo`)).status).toBe(404);
  });

  test("a token limited to some modules gets only their commands", async () => {
    const setup = z
      .object({ secret: z.string() })
      .parse(await (await as(cookie, "POST", "/security/totp/setup")).json());
    await as(cookie, "POST", "/security/totp/enable", {
      code: totpCode(setup.secret, totpStep(new Date())),
    });
    const made = await as(cookie, "POST", "/tokens", {
      name: "Script",
      permissions: { modules: "write" },
      modules: ["tasks"],
    });
    const { secret } = z.object({ secret: z.string() }).parse(await made.json());
    const bearer = { authorization: `Bearer ${secret}` };
    const list = Commands.parse(await (await request(bearer, "GET", "/module-commands")).json());
    expect(list.commands.map((item) => item.command)).toEqual(["focus"]);
    const refused = await request(bearer, "POST", "/module-commands", {
      command: "draftbox_pin",
      args: "by token",
    });
    expect(await refused.json()).toEqual({ outcome: "unknown" });
    expect(await kept(ownerId, "pin:by token")).toBe(0);
  });

  test("the bot runs the same commands", async () => {
    let updateId = 4000;
    const say = (text: string) =>
      postUpdate(api, WEBHOOK, {
        update_id: (updateId += 1),
        message: {
          message_id: updateId,
          date: Math.floor(Date.now() / 1000),
          chat: { id: Number(OWNER_TELEGRAM_ID), type: "private", first_name: "Alex" },
          from: { id: Number(OWNER_TELEGRAM_ID), is_bot: false, first_name: "Alex" },
          text,
          entities: [{ type: "bot_command", offset: 0, length: text.split(" ")[0]?.length ?? 0 }],
        },
      });
    const heard = () =>
      api.telegram
        .messages()
        .map((call) => textOf(call.payload))
        .join("\n");
    api.telegram.clear();
    await say("/draftbox_say from the bot");
    await until(() => heard().includes("from the bot"), "the reply in the bot");
    await say("/draftbox_boom");
    await until(() => heard().includes("Модуль"), "the refusal in the bot");
    await say("/draftbox_wipe gone");
    await until(() => heard().includes("Delete gone"), "the card in the bot");
  });
});
