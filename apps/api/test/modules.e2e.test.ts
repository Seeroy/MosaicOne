import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { totpCode, totpStep } from "@mosaic/core";
import { packModule } from "@mosaic/module-pack";
import { generatePublisherKey, SIGNATURE_FILE, signFiles } from "@mosaic/module-pack/signature";
import { unzipSync, zipSync } from "fflate";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import { textOf } from "@mosaic/telegram/testing";
import { type ApiHarness, OWNER_TELEGRAM_ID, startApi, apiCall, signIn } from "./harness.ts";

const PING = new URL("../../../packages/module-runtime/test/fixtures/ping-module/", import.meta.url)
  .pathname;
const NOTES = new URL("../../../modules/notes/", import.meta.url).pathname;

let api: ApiHarness;
/** the session that opened dangerous actions with a code */
let cookie = "";
/** a second session of the owner: signed in, but with no code entered */
let plainCookie = "";

const Permission = z.object({
  id: z.string(),
  items: z.array(z.string()),
  elevated: z.boolean(),
});
const Pkg = z.object({
  slug: z.string(),
  moduleId: z.string(),
  version: z.string(),
  trust: z.string(),
  status: z.string(),
  lastError: z.string().nullable(),
  signature: z.string(),
  publisherKey: z.string().nullable(),
  author: z.string(),
  permissions: z.array(Permission),
});
const Listed = z.object({ packages: z.array(Pkg) });
const Problem = z.object({
  code: z.string(),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
});

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

const problemOf = async (response: Response): Promise<z.output<typeof Problem>> =>
  Problem.parse(await response.json());

const list = async (): Promise<z.output<typeof Pkg>[]> =>
  Listed.parse(await (await call("GET", "/modules/packages")).json()).packages;

const bySlug = async (slug: string): Promise<z.output<typeof Pkg> | undefined> =>
  (await list()).find((item) => item.slug === slug);

const base64 = (archive: Uint8Array): string => Buffer.from(archive).toString("base64");

const Keyboard = z.object({
  inline_keyboard: z.array(z.array(z.object({ callback_data: z.string() }))),
});

/** The last message of the bot with buttons: the question about trust */
function lastQuestion(): { text: string; confirm: string; decline: string } {
  const sent = api.telegram.messages().at(-1)?.payload;
  const buttons = Keyboard.parse(sent?.["reply_markup"]).inline_keyboard.flat();
  return {
    text: String(sent?.["text"]),
    confirm: buttons[0]?.callback_data ?? "",
    decline: buttons[1]?.callback_data ?? "",
  };
}

const edits = (): string[] =>
  api.telegram.of("editMessageText").map((item) => textOf(item.payload));

let updateId = 0;
const press = (from: bigint, data: string): Promise<Response> =>
  fetch(`${api.base}/api/telegram/webhook`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-telegram-bot-api-secret-token": webhookSecret(Buffer.alloc(32).toString("base64")),
    },
    body: JSON.stringify({
      update_id: (updateId += 1),
      callback_query: {
        id: `cb${updateId}`,
        chat_instance: "ci",
        from: { id: Number(from), is_bot: false, first_name: "Alex" },
        data,
        message: {
          message_id: 7,
          date: 0,
          chat: { id: Number(from), type: "private" },
          text: "question",
        },
      },
    }),
  });

async function until(condition: () => boolean | Promise<boolean>): Promise<void> {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    if (await condition()) return;
    await Bun.sleep(100);
  }
  throw new Error("timed out");
}

const install = (archive: Uint8Array, confirmUnsigned = false, withCookie: string = cookie) =>
  call(
    "POST",
    "/modules/packages",
    { archiveBase64: base64(archive), confirmUnsigned },
    withCookie,
  );

const reviewOf = async (archive: Uint8Array): Promise<unknown> =>
  (await call("POST", "/modules/packages/review", { archiveBase64: base64(archive) })).json();

/** The ping package under another id, with permissions and a dependency, optionally signed */
async function variant(
  options: { signWith?: string; permissions?: object } = {},
): Promise<Uint8Array> {
  const files = unzipSync((await packModule(PING)).archive);
  const manifest = z
    .record(z.string(), z.unknown())
    .parse(JSON.parse(new TextDecoder().decode(files["mosaic-module.json"])));
  files["mosaic-module.json"] = new TextEncoder().encode(
    JSON.stringify({
      ...manifest,
      id: "acme.perm",
      slug: "perm",
      version: "1.0.0",
      author: { name: "Acme" },
      dependencies: { "mosaic.ping": ">=0.0.0" },
      permissions: options.permissions ?? { network: ["api.acme.test"], notify: true },
    }),
  );
  delete files[SIGNATURE_FILE];
  if (options.signWith !== undefined) files[SIGNATURE_FILE] = signFiles(files, options.signWith);
  return zipSync(files);
}

const schemaExists = async (schema: string): Promise<boolean> =>
  (await api.admin.query("SELECT 1 FROM pg_namespace WHERE nspname = $1", [schema])).rowCount === 1;

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  plainCookie = await signIn(api);
  const setup = z
    .object({ secret: z.string() })
    .parse(await (await call("POST", "/security/totp/setup")).json());
  expect(
    (
      await call("POST", "/security/totp/enable", {
        code: totpCode(setup.secret, totpStep(new Date())),
      })
    ).status,
  ).toBe(200);
  expect(await api.installModule(NOTES, "builtin")).toBe("active");
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

describe("the list", () => {
  test("shows a built-in package with its trust, signature, author and permissions", async () => {
    const notes = await bySlug("notes");
    expect(notes).toMatchObject({
      moduleId: "mosaic.notes",
      trust: "builtin",
      status: "active",
      signature: "unsigned",
      publisherKey: null,
      lastError: null,
    });
    expect(notes?.author).toBeString();
    expect(Array.isArray(notes?.permissions)).toBe(true);
  });
});

describe("dangerous actions need a code", () => {
  test("installing without having entered one is refused with STEP_UP_REQUIRED", async () => {
    const answer = await install((await packModule(PING)).archive, true, plainCookie);
    expect(answer.status).toBe(403);
    expect((await problemOf(answer)).code).toBe("STEP_UP_REQUIRED");
    expect(await bySlug("ping")).toBeUndefined();
  });

  test("an API token cannot manage packages, even a write token", async () => {
    const minted = z.object({ secret: z.string() }).parse(
      await (
        await call("POST", "/tokens", {
          name: "Script",
          permissions: { settings: "write" },
          modules: [],
        })
      ).json(),
    );
    const answer = await fetch(`${api.base}/api/modules/packages/notes/disable`, {
      method: "POST",
      headers: { authorization: `Bearer ${minted.secret}` },
    });
    expect(answer.status).toBe(403);
    expect((await bySlug("notes"))?.status).toBe("active");
  });
});

describe("installing", () => {
  test("an unsigned package is refused until the owner confirms, then runs isolated", async () => {
    const archive = (await packModule(PING)).archive;
    const refused = await install(archive);
    expect(refused.status).toBe(409);
    expect(await problemOf(refused)).toEqual({
      code: "MODULE_SIGNATURE_UNCONFIRMED",
      params: { reason: "unsigned" },
    });
    expect(await bySlug("ping")).toBeUndefined();

    const created = await install(archive, true);
    expect(created.status).toBe(201);
    expect(Pkg.parse(await created.json())).toMatchObject({
      slug: "ping",
      trust: "isolated",
      signature: "unsigned",
    });
    expect((await bySlug("ping"))?.status).toBe("active");
  });

  test("a signed package installs without confirmation and shows its publisher", async () => {
    const key = generatePublisherKey();
    const archive = (await packModule(PING, { signingKeyPem: key.privateKeyPem })).archive;
    const answer = await install(archive);
    expect(answer.status).toBe(201);
    const pkg = Pkg.parse(await answer.json());
    expect(pkg).toMatchObject({ signature: "signed", trust: "isolated" });
    expect(pkg.publisherKey).toHaveLength(64);

    // another publisher, or none, after a signed install needs the owner's word again
    const other = (await packModule(PING, { signingKeyPem: generatePublisherKey().privateKeyPem }))
      .archive;
    for (const changed of [other, (await packModule(PING)).archive]) {
      const refused = await install(changed);
      expect(refused.status).toBe(409);
      expect((await problemOf(refused)).params).toEqual({ reason: "publisher_changed" });
    }
    expect((await bySlug("ping"))?.publisherKey).toBe(pkg.publisherKey);
  });

  test("a package changed after signing is refused as badly signed", async () => {
    const files = unzipSync(await variant({ signWith: generatePublisherKey().privateKeyPem }));
    files["locales/en.json"] = new TextEncoder().encode("{}");
    const refused = await install(zipSync(files));
    expect(refused.status).toBe(409);
    expect((await problemOf(refused)).params).toEqual({ reason: "bad_signature" });
  });

  test("a file that is not a package is refused with its own code", async () => {
    const answer = await install(new Uint8Array([1, 2, 3, 4]));
    expect(answer.status).toBe(400);
    expect((await problemOf(answer)).code).toBe("MODULE_PACKAGE_INVALID");
  });

  test("the review says whose a file is and what it needs, and writes nothing", async () => {
    expect(await reviewOf(await variant())).toMatchObject({
      moduleId: "acme.perm",
      installedVersion: null,
      trust: "isolated",
      signature: "unsigned",
      official: false,
      signatureConcern: "unsigned",
      coreFits: true,
      requires: [{ moduleId: "mosaic.ping", range: ">=0.0.0", optional: false, satisfied: true }],
    });
    const { privateKeyPem } = generatePublisherKey();
    expect(await reviewOf(await variant({ signWith: privateKeyPem }))).toMatchObject({
      signature: "signed",
      signatureConcern: null,
    });
    expect(await bySlug("perm")).toBeUndefined();
  });

  test("permissions come with a mark for the risky ones", async () => {
    const created = await install(await variant(), true);
    expect(created.status).toBe(201);
    const pkg = Pkg.parse(await created.json());
    expect(pkg.permissions).toEqual([
      { id: "network", items: ["api.acme.test"], elevated: true },
      { id: "notify", items: [], elevated: false },
    ]);
    expect(pkg.author).toBe("Acme");
  });

  test("an update that asks for more waits until the owner saw it and agreed", async () => {
    const wider = base64(
      await variant({
        permissions: { network: ["api.acme.test", "files.acme.test"], notify: true },
      }),
    );
    const body = { archiveBase64: wider, confirmUnsigned: true };
    const refused = await call("POST", "/modules/packages", body);
    expect(refused.status).toBe(409);
    expect((await problemOf(refused)).code).toBe("MODULE_PERMISSIONS_UNCONFIRMED");

    const review = await call("POST", "/modules/packages/review", { archiveBase64: wider });
    expect(await review.json()).toMatchObject({
      installedVersion: "1.0.0",
      permissions: [
        { id: "network", added: true },
        { id: "notify", added: false },
      ],
    });
    const agreed = await call("POST", "/modules/packages", { ...body, confirmPermissions: true });
    expect(agreed.status).toBe(201);
    // asking for less needs no second yes
    expect((await install(await variant(), true)).status).toBe(201);
  });
});

describe("switching and trust", () => {
  test("switching a package off stops it and on starts it again", async () => {
    const off = await call("POST", "/modules/packages/ping/disable");
    expect(off.status).toBe(200);
    expect(Pkg.parse(await off.json()).status).toBe("disabled");
    expect((await bySlug("ping"))?.status).toBe("disabled");

    const on = await call("POST", "/modules/packages/ping/enable");
    expect(Pkg.parse(await on.json()).status).toBe("active");
  });

  test("a built-in package cannot be promoted", async () => {
    const answer = await call("POST", "/modules/packages/notes/trust", {});
    expect(answer.status).toBe(409);
    expect((await problemOf(answer)).code).toBe("MODULE_TRUST_FIXED");
  });

  test("promotion needs a code, and a package without a valid signature the owner's word", async () => {
    const noCode = await call("POST", "/modules/packages/perm/trust", {}, plainCookie);
    expect(noCode.status).toBe(403);

    // perm was installed unsigned; ping was signed above
    const refused = await call("POST", "/modules/packages/perm/trust", {});
    expect(refused.status).toBe(409);
    expect((await problemOf(refused)).params).toEqual({ reason: "unsigned" });
    expect((await bySlug("perm"))?.trust).toBe("isolated");

    const confirmed = await call("POST", "/modules/packages/perm/trust", { confirmUnsigned: true });
    expect(confirmed.status).toBe(200);
    // the step-up on the web asks, the package changes only after the answer in Telegram
    expect(await confirmed.json()).toMatchObject({ trust: "isolated", confirmation: "telegram" });
    const question = lastQuestion();
    expect(question.text).toContain("api.acme.test");

    // a stranger who learnt the request id gets silence
    await press(OWNER_TELEGRAM_ID + 1n, question.confirm);
    expect((await bySlug("perm"))?.trust).toBe("isolated");

    await press(OWNER_TELEGRAM_ID, question.confirm);
    await until(async () => (await bySlug("perm"))?.trust === "trusted");

    const signed = await call("POST", "/modules/packages/ping/trust", {});
    expect(signed.status).toBe(200);
    const declined = lastQuestion();
    await press(OWNER_TELEGRAM_ID, declined.decline);
    // the same request cannot be answered twice
    await press(OWNER_TELEGRAM_ID, declined.confirm);
    await until(() => edits().at(-1)?.includes("устарел") === true);
    expect((await bySlug("ping"))?.trust).toBe("isolated");

    expect((await call("POST", "/modules/packages/ping/trust", {})).status).toBe(200);
    await press(OWNER_TELEGRAM_ID, lastQuestion().confirm);
    await until(async () => (await bySlug("ping"))?.trust === "trusted");
    await until(async () => (await bySlug("ping"))?.status === "active");
  });

  test("an update keeps the trust level it had", async () => {
    const key = generatePublisherKey();
    expect((await call("POST", "/modules/packages/ping/disable")).status).toBe(200);
    // ping was signed by another key above, so the update is confirmed, and the tier stays trusted
    const archive = (await packModule(PING, { signingKeyPem: key.privateKeyPem })).archive;
    const updated = await install(archive, true);
    expect(updated.status).toBe(201);
    expect(Pkg.parse(await updated.json())).toMatchObject({ trust: "trusted", status: "disabled" });
    await call("POST", "/modules/packages/ping/enable");
  });
});

describe("removing", () => {
  test("a package others depend on is refused", async () => {
    const answer = await call("DELETE", "/modules/packages/ping");
    expect(answer.status).toBe(409);
    expect(await problemOf(answer)).toEqual({
      code: "MODULE_HAS_DEPENDENTS",
      params: { modules: "acme.perm" },
    });
  });

  test("removing keeps the data, removing with data needs a code and drops the schema", async () => {
    expect((await call("DELETE", "/modules/packages/perm")).status).toBe(204);
    expect(await bySlug("perm")).toBeUndefined();
    expect(await schemaExists("mod_perm")).toBe(true);

    const noCode = await call("DELETE", "/modules/packages/ping/data", undefined, plainCookie);
    expect(noCode.status).toBe(403);
    expect((await problemOf(noCode)).code).toBe("STEP_UP_REQUIRED");
    expect(await bySlug("ping")).toBeDefined();

    expect((await call("DELETE", "/modules/packages/ping/data")).status).toBe(204);
    expect(await bySlug("ping")).toBeUndefined();
    expect(await schemaExists("mod_ping")).toBe(false);
  });

  test("an unknown package is a 404", async () => {
    expect((await call("DELETE", "/modules/packages/nothing")).status).toBe(404);
    expect((await call("POST", "/modules/packages/nothing/enable")).status).toBe(404);
  });
});

describe("the audit log", () => {
  const AuditRow = z.object({
    action: z.string(),
    module_id: z.string().nullable(),
    result: z.string(),
    changes: z.array(
      z.object({ field: z.string(), from: z.unknown().optional(), to: z.unknown().optional() }),
    ),
    details: z.record(z.string(), z.unknown()).nullable(),
  });

  const rows = async (action: string): Promise<z.output<typeof AuditRow>[]> => {
    // entries are written after the answer is sent
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const found = (
        await api.admin.query(
          "SELECT action, module_id, result, changes, details FROM audit_log WHERE action = $1 ORDER BY created_at",
          [action],
        )
      ).rows.map((row) => AuditRow.parse(row));
      if (found.length > 0) return found;
      await Bun.sleep(100);
    }
    return [];
  };

  test("install, trust, switching and removal are named, tied to the module and carry a diff", async () => {
    const installs = await rows("module.install");
    const update = installs.find((entry) => entry.details?.["update"] === true);
    expect(update?.module_id).toBe("ping");
    expect(update?.changes.map((change) => change.field)).toContain("signature");

    const perm = installs.find((entry) => entry.module_id === "perm");
    expect(perm?.changes.find((change) => change.field === "permissions")?.to).toEqual([
      "network (elevated)",
      "notify",
    ]);
    expect(perm?.details).toMatchObject({ confirmedUnsigned: true });

    const trust = await rows("module.trust");
    expect(trust.some((entry) => entry.module_id === "perm" && entry.result === "success")).toBe(
      true,
    );
    expect(trust.some((entry) => entry.result === "failed")).toBe(true);
    const done = async (action: string) =>
      (await rows(action)).find((entry) => entry.result === "success");
    expect((await done("module.disable"))?.changes).toEqual([
      { field: "enabled", from: true, to: false },
    ]);
    expect((await done("module.enable"))?.module_id).toBe("ping");
    expect((await done("module.remove"))?.module_id).toBe("perm");
    expect((await done("module.remove-data"))?.details).toMatchObject({ deleteData: true });
  });
});
