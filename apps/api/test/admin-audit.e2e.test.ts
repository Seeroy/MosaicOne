import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { createScopedClient, DEFAULT_RIGHTS, purgeAudit, runAsSystem } from "@mosaic/core";
import { type HostFacts, telemetryPass } from "@mosaic/instance";
import { Logger } from "@nestjs/common";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import {
  apiCall,
  type ApiHarness,
  codeInLink,
  json,
  postUpdate,
  signIn,
  startApi,
} from "./harness.ts";

// what an administrator did stays on a trail of its own, and nobody's words reach it or the log (M6)

setDefaultTimeout(120_000);

const SAM = 710001;
const KIM = 710002;
const WEBHOOK = webhookSecret(Buffer.alloc(32).toString("base64"));
const SAM_SECRET = "Sam private project";
const KIM_SECRET = "Kim budget plan";

let api: ApiHarness;
let owner = "";
let sam = "";
let kim = "";
let samId = "";
let kimId = "";

const call = apiCall(
  () => api.base,
  () => owner,
);

const Entry = z.object({
  action: z.string(),
  actor: z.string(),
  category: z.string(),
  changes: z.array(z.object({ field: z.string() }).loose()),
});
const Mine = z.object({ entries: z.array(Entry) });
const Admin = z.object({
  entries: z.array(
    z.object({
      adminName: z.string().nullable(),
      action: z.string(),
      targetUserId: z.string().nullable(),
      targetName: z.string().nullable(),
      result: z.string(),
    }),
  ),
  nextCursor: z.string().nullable(),
});
const Problem = z.object({ code: z.string() });
const Made = z.object({ botLink: z.string() });
const Logs = z.object({
  entries: z.array(
    z.object({ hidden: z.boolean(), message: z.string(), stack: z.string().nullable() }),
  ),
});

let updateId = 500;
const deliver = (update: Record<string, unknown>): Promise<Response> =>
  postUpdate(api, WEBHOOK, { update_id: (updateId += 1), ...update });
const person = (id: number) => ({ id, is_bot: false, first_name: `P${id}`, language_code: "en" });
const say = (id: number, text: string) =>
  deliver({
    message: {
      message_id: updateId + 1,
      date: Math.floor(Date.now() / 1000),
      chat: { id, type: "private", first_name: "P" },
      from: person(id),
      text,
      entities: [{ type: "bot_command", offset: 0, length: text.split(" ")[0]?.length ?? 0 }],
    },
  });
const press = (id: number, data: string) =>
  deliver({
    callback_query: {
      id: "cb",
      chat_instance: "ci",
      from: person(id),
      data,
      message: { message_id: 7, date: 0, chat: { id, type: "private", first_name: "P" } },
    },
  });

async function join(telegramId: number): Promise<string> {
  const response = await call("POST", "/api/accounts/invites", {});
  const code = codeInLink((await json(response, Made)).botLink, "join_");
  await say(telegramId, `/start join_${code}`);
  await press(telegramId, `jn:y:${code}`);
  const found = await api.admin.query(`SELECT id FROM "user" WHERE telegram_id = $1`, [telegramId]);
  return String(found.rows[0]?.["id"]);
}

const as = (cookie: string, method: string, path: string, body?: unknown) =>
  call(method, path, body, cookie);

beforeAll(async () => {
  api = await startApi();
  owner = await signIn(api);
  expect((await call("PUT", "/api/accounts/registration", { mode: "invite" })).status).toBe(200);
  samId = await join(SAM);
  kimId = await join(KIM);
  sam = await signIn(api, { telegramId: BigInt(SAM) });
  kim = await signIn(api, { telegramId: BigInt(KIM) });
  // each account stores words of its own, which no trail and no log of the administrator may repeat
  expect((await as(sam, "POST", "/api/projects", { title: SAM_SECRET })).status).toBe(201);
  expect((await as(kim, "POST", "/api/projects", { title: KIM_SECRET })).status).toBe(201);
}, 240_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const audit = async (cookie: string, query = "") =>
  Mine.parse(await (await as(cookie, "GET", `/api/audit?limit=100${query}`)).json());
const trail = async () =>
  Admin.parse(await (await call("GET", "/api/audit/administrators")).json());

describe("the audit of administrators", () => {
  test("holds who did what to whom, and nothing of anyone's content", async () => {
    expect((await call("POST", `/api/accounts/${samId}/block`)).status).toBe(200);
    expect((await call("POST", `/api/accounts/${samId}/unblock`)).status).toBe(200);
    // a block ends the sessions
    sam = await signIn(api, { telegramId: BigInt(SAM) });
    const rights = { ...DEFAULT_RIGHTS, shared: { ...DEFAULT_RIGHTS.shared, monthlyRub: 25 } };
    expect((await call("PUT", `/api/accounts/${samId}/rights`, { rights })).status).toBe(204);
    expect((await call("PUT", "/api/accounts/registration", { mode: "closed" })).status).toBe(200);

    const found = await trail();
    const actions = found.entries.map((entry) => entry.action);
    for (const action of [
      "account.block",
      "account.unblock",
      "account.rights.update",
      "account.registration",
      "account.invite.create",
    ]) {
      expect(actions).toContain(action);
    }
    const blocked = found.entries.find((entry) => entry.action === "account.block");
    expect(blocked).toMatchObject({ targetUserId: samId, result: "success" });
    expect(blocked?.targetName).not.toBeNull();
    // the hub's own settings have no account behind them
    expect(
      found.entries.find((entry) => entry.action === "account.registration")?.targetUserId,
    ).toBeNull();
    const everything = JSON.stringify(found);
    expect(everything).not.toContain(SAM_SECRET);
    expect(everything).not.toContain(KIM_SECRET);
    const stored = JSON.stringify((await api.admin.query("SELECT * FROM admin_audit_log")).rows);
    expect(stored).not.toContain(SAM_SECRET);
    expect(stored).not.toContain(KIM_SECRET);
  });

  test("is closed to an ordinary account, whatever it asks", async () => {
    for (const cookie of [sam, kim]) {
      const refused = await as(cookie, "GET", "/api/audit/administrators");
      expect(refused.status).toBe(403);
      expect(Problem.parse(await refused.json()).code).toBe("ADMIN_REQUIRED");
    }
    expect((await fetch(`${api.base}/api/audit/administrators`)).status).toBe(401);
  });

  test("an account sees what the administrator did to it, another one does not", async () => {
    const theirs = (await audit(sam)).entries.filter((entry) => entry.actor === "administrator");
    expect(theirs.map((entry) => entry.action).toSorted()).toEqual([
      "administrator.account.block",
      "administrator.account.rights.update",
      "administrator.account.unblock",
    ]);
    expect(theirs.every((entry) => entry.category === "account")).toBe(true);
    const text = JSON.stringify(theirs);
    // the administrator's name, the connections behind a limit and the others' words are not in it
    expect(text).not.toContain(KIM_SECRET);
    expect(text).not.toContain("providerId");
    const rightsRow = theirs.find(
      (entry) => entry.action === "administrator.account.rights.update",
    );
    expect(rightsRow?.changes.length).toBeGreaterThan(0);

    const others = await audit(kim);
    expect(others.entries.filter((entry) => entry.actor === "administrator")).toEqual([]);
    expect(JSON.stringify(others)).not.toContain(SAM_SECRET);
    // the administrator's own journal holds their steps as they did them, not the copies made for others
    const mine = await audit(owner);
    expect(mine.entries.filter((entry) => entry.actor === "administrator")).toEqual([]);
    expect(JSON.stringify(mine)).not.toContain(SAM_SECRET);
  });

  test("an account never sees the trail of an account that is not its own", async () => {
    expect((await call("POST", `/api/accounts/${kimId}/block`)).status).toBe(200);
    expect((await call("POST", `/api/accounts/${kimId}/unblock`)).status).toBe(200);
    kim = await signIn(api, { telegramId: BigInt(KIM) });
    const samSees = (await audit(sam)).entries.filter((entry) => entry.actor === "administrator");
    expect(samSees.map((entry) => entry.action)).not.toContain(
      "administrator.account.registration",
    );
    expect(samSees).toHaveLength(3);
    const kimSees = (await audit(kim)).entries.filter((entry) => entry.actor === "administrator");
    expect(kimSees.map((entry) => entry.action).toSorted()).toEqual([
      "administrator.account.block",
      "administrator.account.unblock",
    ]);
  });

  test("a step on one account can be told from the others by the filter", async () => {
    const only = Admin.parse(
      await (await call("GET", `/api/audit/administrators?accountId=${kimId}`)).json(),
    );
    expect(only.entries.length).toBeGreaterThan(0);
    expect(only.entries.every((entry) => entry.targetUserId === kimId)).toBe(true);
  });

  test("is kept as long as the audit is kept", async () => {
    await api.admin.query("UPDATE admin_audit_log SET created_at = now() - interval '400 days'");
    const prisma = createScopedClient(api.databaseUrl);
    expect(await runAsSystem(() => purgeAudit(prisma, 365))).toBeGreaterThan(0);
    expect((await trail()).entries).toEqual([]);
  });
});

describe("the log the administrator reads", () => {
  test("a line written for nobody carries no words of the accounts", async () => {
    const probe = new Logger("Probe");
    probe.error(
      `import failed for "${SAM_SECRET}" title: ${KIM_SECRET}, sam@acme.test, file Kim budget.xlsx`,
      `Error: failed on '${SAM_SECRET}'\n  at run (src/import.ts:10:5)`,
    );
    probe.warn(`sync of ${KIM_SECRET} skipped`.replace(KIM_SECRET, `"${KIM_SECRET}"`));
    // the copy is written after the line is printed
    let text = "";
    for (let attempt = 0; attempt < 30 && text === ""; attempt += 1) {
      await Bun.sleep(100);
      const rows = (await api.admin.query("SELECT message, stack FROM app_log")).rows;
      if (rows.some((row) => String(row["message"]).includes("import failed")))
        text = JSON.stringify(rows);
    }
    expect(text).not.toBe("");
    const shown = Logs.parse(await (await call("GET", "/api/logs/errors?limit=100")).json());
    const everything = JSON.stringify(shown) + text;
    for (const secret of [SAM_SECRET, KIM_SECRET, "sam@acme.test", "budget.xlsx"]) {
      expect(everything).not.toContain(secret);
    }
    expect(shown.entries.some((entry) => entry.message.includes("import failed"))).toBe(true);
  });

  test("a line of an account is only a fact for the administrator, and not at all for the other account", async () => {
    await api.admin.query(
      `INSERT INTO app_log (level, process, user_id, message) VALUES ('error', 'api', $1, $2), ('error', 'api', $3, $4)`,
      [samId, `broke on ${SAM_SECRET}`, kimId, `broke on ${KIM_SECRET}`],
    );
    const byOwner = await seen(owner);
    expect(byOwner).not.toContain(SAM_SECRET);
    expect(byOwner).not.toContain(KIM_SECRET);
    const bySam = await seen(sam);
    expect(bySam).toContain(SAM_SECRET);
    expect(bySam).not.toContain(KIM_SECRET);
    const byKim = await seen(kim);
    expect(byKim).toContain(KIM_SECRET);
    expect(byKim).not.toContain(SAM_SECRET);
  });
});

const seen = async (cookie: string) =>
  JSON.stringify(Logs.parse(await (await as(cookie, "GET", "/api/logs/errors?limit=100")).json()));

const Preview = z.object({ report: z.looseObject({ volumes: z.record(z.string(), z.string()) }) });
const HOST: HostFacts = {
  version: "0.0.0-test",
  install: "bare",
  os: "linux",
  arch: "x64",
  bun: "1.4.0",
  cpus: 2,
  ramGb: 4,
  uptimeHours: 1,
  telegramEnabled: false,
};

describe("the statistics of the installation", () => {
  test("carry the number of accounts only as a basket, with no one named", async () => {
    const preview = Preview.parse(await (await call("GET", "/api/privacy/preview")).json());
    // the administrator and two accounts
    expect(preview.report.volumes["accounts"]).toBe("2-5");
    expect(Object.keys(preview.report.volumes).toSorted()).toEqual([
      "accounts",
      "artifacts",
      "conversations",
      "notes",
      "tasks",
    ]);
    const text = JSON.stringify(preview.report);
    for (const word of [SAM_SECRET, KIM_SECRET, String(SAM), String(KIM), samId, kimId, "P71000"]) {
      expect(text).not.toContain(word);
    }
    for (const cookie of [sam, kim]) {
      const refused = await as(cookie, "GET", "/api/privacy/preview");
      expect(refused.status).toBe(403);
    }
  });

  test("send nothing after a refusal or with the environment off, whoever the accounts are", async () => {
    const prisma = createScopedClient(api.databaseUrl);
    const requests: string[] = [];
    const pass = (environment: Record<string, string | undefined>) =>
      telemetryPass(
        prisma,
        {
          url: "http://localhost:9/report",
          environment,
          host: () => HOST,
          post: async (url) => {
            requests.push(url);
            return new Response("ok");
          },
          completedAt: "2026-12-03T10:00:00.000Z",
        },
        new Date("2026-12-10T12:00:00Z"),
      );
    expect((await call("PUT", "/api/privacy", { send: false })).status).toBe(200);
    expect(await pass({})).toBe("disabled");
    expect((await call("PUT", "/api/privacy", { send: true })).status).toBe(200);
    expect(await pass({ MOSAIC_TELEMETRY: "off" })).toBe("disabled");
    expect(requests).toEqual([]);
    expect(await pass({})).toBe("sent");
    expect(requests).toHaveLength(1);
    await prisma.$disconnect();
  });
});
