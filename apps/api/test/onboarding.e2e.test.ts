import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createScopedClient } from "@mosaic/core";
import { type HostFacts, telemetryPass } from "@mosaic/instance";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

let api: ApiHarness;
let prisma: ReturnType<typeof createScopedClient>;
let cookie = "";
const requests: string[] = [];
let collector: ReturnType<typeof Bun.serve>;

const Onboarding = z.object({ step: z.number(), steps: z.array(z.string()), done: z.boolean() });
const Privacy = z.object({
  send: z.boolean().nullable(),
  locked: z.boolean(),
  lastSentAt: z.string().nullable(),
  theme: z.enum(["dark", "light"]).nullable(),
});
const Preview = z.object({ report: z.record(z.string(), z.unknown()), bytes: z.number() });

const host: HostFacts = {
  version: "0.0.0",
  install: "bare",
  os: "linux",
  arch: "x64",
  bun: "1.4.5",
  cpus: 4,
  ramGb: 8,
  uptimeHours: 2,
  telegramEnabled: false,
};

beforeAll(async () => {
  api = await startApi();
  prisma = createScopedClient(api.databaseUrl);
  collector = Bun.serve({
    port: 0,
    fetch: async (request) => {
      requests.push(await request.text());
      return new Response("ok");
    },
  });
  cookie = await signIn(api);
}, 180_000);

afterAll(async () => {
  collector?.stop(true);
  await prisma?.$disconnect();
  await api?.stop();
}, 60_000);

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

const pass = (
  environment: Record<string, string | undefined>,
  completedAt: string | null,
  now: Date,
) =>
  telemetryPass(
    prisma,
    {
      url: `http://localhost:${collector.port}/report`,
      environment,
      host: () => host,
      post: (url, init) => fetch(url, init),
      completedAt,
    },
    now,
  );

describe("the first-run wizard", () => {
  test("progress is kept on the server, can be finished and restarted", async () => {
    expect(Onboarding.parse(await (await call("GET", "/onboarding")).json())).toMatchObject({
      step: 0,
      done: false,
    });
    await call("PUT", "/onboarding/progress", { step: 3 });
    expect(Onboarding.parse(await (await call("GET", "/onboarding")).json()).step).toBe(3);
    expect((await call("PUT", "/onboarding/progress", { step: 99 })).status).toBe(400);
    expect(Onboarding.parse(await (await call("POST", "/onboarding/complete")).json()).done).toBe(
      true,
    );
    expect(
      Onboarding.parse(await (await call("POST", "/onboarding/restart")).json()),
    ).toMatchObject({ step: 0, done: false });
    await call("POST", "/onboarding/complete");
  });

  test("the profile takes a language and a real time zone", async () => {
    expect(
      (await call("PUT", "/profile", { language: "en", timezone: "Europe/Berlin" })).status,
    ).toBe(200);
    expect(await (await call("GET", "/profile")).json()).toEqual({
      language: "en",
      timezone: "Europe/Berlin",
    });
    expect(
      (await call("PUT", "/profile", { language: "en", timezone: "Mars/Olympus" })).status,
    ).toBe(400);
  });
});

describe("the tour of the hub", () => {
  const Tour = z.object({ seen: z.array(z.string()), done: z.boolean() });
  const read = async (response: Promise<Response>) => Tour.parse(await (await response).json());

  test("passed steps are remembered once, the tour can be closed and taken again", async () => {
    expect(await read(call("GET", "/tour"))).toEqual({ seen: [], done: false });
    await call("POST", "/tour/steps", { step: "home" });
    await call("POST", "/tour/steps", { step: "module:notes" });
    await call("POST", "/tour/steps", { step: "home" });
    expect(await read(call("GET", "/tour"))).toEqual({
      seen: ["home", "module:notes"],
      done: false,
    });
    expect((await call("POST", "/tour/steps", { step: "Not a step" })).status).toBe(400);
    expect((await read(call("POST", "/tour/finish", { skipped: true }))).done).toBe(true);
    expect(await read(call("POST", "/tour/restart"))).toEqual({ seen: [], done: false });
    const audited = await api.admin.query(
      "SELECT action FROM audit_log WHERE action LIKE 'tour.%' ORDER BY action",
    );
    expect(audited.rows.map((row) => row.action)).toEqual(["tour.finish", "tour.restart"]);
  });

  test("it is closed to a visitor without a session", async () => {
    expect((await fetch(`${api.base}/api/tour`)).status).toBe(401);
  });
});

const miss = async () => {
  await call("GET", "/artifacts/01a227a9-c540-750d-9497-9565d6a3dca6");
  await Bun.sleep(200);
};
const choose = async (send: boolean) =>
  Privacy.parse(await (await call("PUT", "/privacy", { send })).json());
const tell = async (theme: string) =>
  Privacy.parse(await (await call("PUT", "/privacy/theme", { theme })).json()).theme;

describe("anonymous statistics", () => {
  test("the preview is the report itself, with no content in it", async () => {
    const preview = Preview.parse(await (await call("GET", "/privacy/preview")).json());
    const text = JSON.stringify(preview.report);
    expect(preview.report["schema"]).toBe(1);
    expect(preview.bytes).toBeLessThan(8 * 1024);
    // no names, texts, addresses or ids of the owner
    expect(text).not.toMatch(/alex@|acme|telegram_id|424242/i);
  });

  test("before a choice and after a refusal not one request reaches the collector", async () => {
    const completed = "2026-12-03T10:00:00.000Z";
    const later = new Date("2026-12-03T12:00:00Z");
    expect(await pass({}, completed, later)).toBe("disabled");
    expect(requests).toHaveLength(0);

    await call("PUT", "/privacy", { send: false });
    expect(await pass({}, completed, later)).toBe("disabled");
    expect(requests).toHaveLength(0);
  });

  test("after 'send' the first report waits ten minutes, then goes once a day; the environment forbids it for good", async () => {
    const completed = "2026-12-03T10:00:00.000Z";
    expect(Privacy.parse(await (await call("PUT", "/privacy", { send: true })).json()).send).toBe(
      true,
    );

    expect(await pass({}, completed, new Date("2026-12-03T10:05:00Z"))).toBe("not-due");
    expect(await pass({}, completed, new Date("2026-12-03T10:11:00Z"))).toBe("sent");
    expect(requests).toHaveLength(1);
    expect(JSON.parse(requests[0] ?? "{}").instance.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(await pass({}, completed, new Date("2026-12-03T20:00:00Z"))).toBe("not-due");
    expect(await pass({}, completed, new Date("2026-12-04T10:12:00Z"))).toBe("sent");
    expect(requests).toHaveLength(2);

    expect(
      await pass({ MOSAIC_TELEMETRY: "off" }, completed, new Date("2026-12-10T00:00:00Z")),
    ).toBe("disabled");
    expect(requests).toHaveLength(2);
    const state = Privacy.parse(await (await call("GET", "/privacy")).json());
    expect(state.lastSentAt).not.toBeNull();
  });

  test("error answers and the theme are collected only while sending is on", async () => {
    const Report = z.object({
      report: z.object({
        errors: z.array(z.object({ code: z.string(), count: z.number() })),
        interface: z.object({ theme: z.string().nullable() }),
      }),
    });
    const report = async (query = "") =>
      Report.parse(await (await call("GET", `/privacy/preview${query}`)).json()).report;
    const notFound = async () =>
      (await report()).errors.find((item) => item.code === "NOT_FOUND")?.count ?? 0;

    await choose(false);
    const before = await notFound();
    await miss();
    expect(await notFound()).toBe(before);
    expect(await tell("light")).toBeNull();
    // a preview before the choice names the theme of the asking browser
    expect((await report("?theme=light")).interface.theme).toBe("light");

    await choose(true);
    await miss();
    await miss();
    expect(await notFound()).toBe(before + 2);
    expect(await tell("light")).toBe("light");
    expect((await report()).interface.theme).toBe("light");
    expect((await choose(false)).theme).toBeNull();
  });

  test("the choice is audited", async () => {
    await Bun.sleep(300);
    const rows = await api.admin.query(
      "SELECT count(*) FROM audit_log WHERE action = 'privacy.statistics'",
    );
    expect(rows.rows[0]?.count).toBe("5");
  });
});

describe("Telegram widgets", () => {
  test("they are off by default, can be turned on and off, and the change is audited", async () => {
    expect(await (await call("GET", "/telegram/settings")).json()).toEqual({
      widgets: false,
      usage: false,
    });
    expect((await call("PUT", "/telegram/settings", { widgets: true })).status).toBe(200);
    expect(await (await call("GET", "/telegram/settings")).json()).toEqual({
      widgets: true,
      usage: false,
    });
    await call("PUT", "/telegram/settings", { widgets: false });
    expect(await (await call("GET", "/telegram/settings")).json()).toEqual({
      widgets: false,
      usage: false,
    });
    await Bun.sleep(300);
    const rows = await api.admin.query(
      "SELECT count(*) FROM audit_log WHERE action = 'telegram.settings'",
    );
    expect(rows.rows[0]?.count).toBe("2");
  });
});
