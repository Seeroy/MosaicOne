import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { createScopedClient, DEFAULT_RIGHTS, runAsSystem } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { schedule } from "@mosaic/scheduler";
import { textOf } from "@mosaic/telegram/testing";
import { z } from "zod";
import { type ApiHarness, OWNER_TELEGRAM_ID, signIn, startApi, wait } from "./harness.ts";
import { addUser } from "./isolation/seed.ts";

setDefaultTimeout(60_000);

const ZONE = "Europe/Moscow";
const SAM_TELEGRAM_ID = 515151n;

let api: ApiHarness;
let prisma: ReturnType<typeof createScopedClient>;
let manager: ModuleManager;
let owner = { userId: "", cookie: "" };
let sam = { userId: "", cookie: "" };

const clock = (date: Date): string =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(date)
    .replace(" ", "T");
const today = clock(new Date()).slice(0, 10);
const dayAt = (days: number): string =>
  new Date(Date.parse(`${today}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

const request = (who: { cookie: string }, method: string, path: string, body?: unknown) =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: {
      cookie: who.cookie,
      ...(body !== undefined && { "content-type": "application/json" }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
const made = async (who: { cookie: string }, path: string, body: unknown): Promise<string> => {
  const response = await request(who, "POST", path, body);
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
  return z.object({ id: z.string() }).parse(await response.json()).id;
};
const event = (who: { cookie: string }, calendarId: string, title: string, fields: object) =>
  made(who, "/calendar/events", { calendarId, title, ...fields });
const defaultCalendar = async (who: { cookie: string }): Promise<string> => {
  const found = z
    .object({ calendars: z.array(z.object({ id: z.string() })) })
    .parse(await (await request(who, "GET", "/calendar/calendars")).json());
  return String(found.calendars[0]?.id);
};

/** Brings a brief due now and hands back what the web inbox of the account then shows */
async function brief(
  who: { userId: string; cookie: string },
  edition: "morning" | "evening",
  title = "Утренняя сводка",
): Promise<string> {
  await api.admin.query("DELETE FROM notification WHERE title = $1 AND user_id = $2", [
    title,
    who.userId,
  ]);
  await wait(async () => {
    const rows = await api.admin.query(
      "SELECT 1 FROM scheduled_fire WHERE key = $1 AND user_id = $2",
      [`brief.${edition}`, who.userId],
    );
    return rows.rowCount ? true : undefined;
  }, "the default schedule");
  await runAsSystem(() =>
    schedule(prisma, {
      userId: who.userId,
      source: "core",
      key: `brief.${edition}`,
      at: clock(new Date()),
      timeZone: ZONE,
      rrule: "FREQ=DAILY",
      title,
    }),
  );
  await api.admin.query(
    "UPDATE scheduled_fire SET paused_at = NULL WHERE key = $1 AND user_id = $2",
    [`brief.${edition}`, who.userId],
  );
  return wait(async () => {
    const inbox = z
      .object({ notifications: z.array(z.object({ title: z.string(), body: z.string() })) })
      .parse(await (await request(who, "GET", "/notifications")).json());
    return inbox.notifications.find((item) => item.title === title)?.body;
  }, `the ${edition} brief`);
}

const toldTo = (telegramId: bigint): string =>
  api.telegram
    .messages()
    .filter((call) => String(call.payload["chat_id"]) === String(telegramId))
    .map((call) => textOf(call.payload))
    .join("\n");

beforeAll(async () => {
  api = await startApi({ worker: true });
  prisma = createScopedClient(api.databaseUrl);
  const cookie = await signIn(api);
  expect(
    await api.installModule(
      new URL("../../../modules/reminders/", import.meta.url).pathname,
      "builtin",
    ),
  ).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
  owner = {
    cookie,
    userId: String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id),
  };
  sam = await addUser(prisma, SAM_TELEGRAM_ID, DEFAULT_RIGHTS);
  await api.admin.query('UPDATE "user" SET timezone = $1', [ZONE]);

  const mine = await defaultCalendar(owner);
  const hidden = await made(owner, "/calendar/calendars", { name: "Muted", color: "sky" });
  expect(
    (await request(owner, "PUT", "/calendar/settings", { hiddenCalendars: [hidden] })).status,
  ).toBe(200);
  await event(owner, mine, "Acme planning", {
    start: `${today}T14:00`,
    end: `${today}T15:00`,
    location: "Room 4",
  });
  await event(owner, mine, "Acme standup", {
    start: `${dayAt(-14)}T09:15`,
    end: `${dayAt(-14)}T09:30`,
    rrule: "FREQ=DAILY",
  });
  await event(owner, mine, "Acme offsite", { start: today, end: today, allDay: true });
  await event(owner, mine, "Acme review", { start: `${dayAt(1)}T11:00`, end: `${dayAt(1)}T12:00` });
  await event(owner, hidden, "Muted meeting", { start: `${today}T16:00`, end: `${today}T17:00` });
  await manager.callTool(
    "reminders.create",
    { text: "Call the plumber", at: `${today}T23:59` },
    { userId: owner.userId, locale: "ru", timeZone: ZONE },
  );

  await event(sam, await defaultCalendar(sam), "Bravo dentist", {
    start: `${today}T10:00`,
    end: `${today}T11:00`,
  });
  await event(sam, await defaultCalendar(sam), "Bravo tomorrow", {
    start: `${dayAt(1)}T12:00`,
    end: `${dayAt(1)}T13:00`,
  });
  await manager.callTool(
    "reminders.create",
    { text: "Bravo secret reminder", at: `${today}T23:58` },
    { userId: sam.userId, locale: "ru", timeZone: ZONE },
  );
  // the package is switched off after it has something to say
  expect((await request(sam, "PUT", "/modules/mine/reminders", { on: false })).status).toBe(200);
}, 240_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await api?.stop();
}, 60_000);

describe("calendar events in the briefs", () => {
  test("the morning lists the day, all-day first, then by the clock, without the muted calendar", async () => {
    const body = await brief(owner, "morning");
    expect(body.split("\n\n")[0]).toBe(
      [
        "События сегодня",
        "• Весь день: Acme offsite",
        "• 09:15-09:30 Acme standup",
        "• 14:00-15:00 Acme planning, Room 4",
      ].join("\n"),
    );
    // reminders speak for their own layer, once
    expect(body.split("Call the plumber")).toHaveLength(2);
    for (const absent of ["Muted meeting", "Acme review", "Bravo"])
      expect(body).not.toContain(absent);
    await wait(
      async () => (toldTo(OWNER_TELEGRAM_ID).includes("Acme offsite") ? true : undefined),
      "the brief in Telegram",
    );
  });

  test("another account gets its own events and nothing of a package it switched off", async () => {
    const body = await brief(sam, "morning");
    expect(body).toBe("События сегодня\n• 10:00-11:00 Bravo dentist");
    await wait(
      async () => (toldTo(SAM_TELEGRAM_ID).includes("Bravo dentist") ? true : undefined),
      "the brief of the second account",
    );
    expect(toldTo(SAM_TELEGRAM_ID)).not.toContain("Acme");
    expect(toldTo(OWNER_TELEGRAM_ID)).not.toContain("Bravo");
  });

  test("the evening lists tomorrow, in the language of the account", async () => {
    await api.admin.query(`UPDATE "user" SET language = 'en' WHERE id = $1`, [owner.userId]);
    const body = await brief(owner, "evening", "Evening brief");
    expect(body.split("\n\n")[0]).toBe(
      ["Events tomorrow", "• 09:15-09:30 Acme standup", "• 11:00-12:00 Acme review"].join("\n"),
    );
    expect(body).not.toContain("Acme planning");
    expect(body).not.toContain("Bravo");
  });

  test("inside the evening talk it stays the events of the account alone", async () => {
    const settings = z
      .looseObject({})
      .parse(await (await request(owner, "GET", "/asks/settings")).json());
    const saved = await request(owner, "PUT", "/asks/settings", {
      ...settings,
      modules: undefined,
      muted: undefined,
      enabled: true,
      evening: true,
    });
    expect(saved.status).toBe(200);
    await api.admin.query("DELETE FROM notification WHERE user_id = $1", [owner.userId]);
    // the talk composes its brief itself, outside the scope the brief job sets
    for (const key of ["brief.evening", "ask.evening"])
      await runAsSystem(() =>
        schedule(prisma, {
          userId: owner.userId,
          source: "core",
          key,
          at: clock(new Date()),
          timeZone: ZONE,
          rrule: "FREQ=DAILY",
          title: key,
        }),
      );
    await api.admin.query("UPDATE scheduled_fire SET paused_at = NULL WHERE user_id = $1", [
      owner.userId,
    ]);
    const body = await wait(async () => {
      const rows = await api.admin.query("SELECT body FROM notification WHERE user_id = $1", [
        owner.userId,
      ]);
      const found = rows.rows.map((row) => String(row.body));
      return found.find((text) => text.includes("Events tomorrow"));
    }, "the talk with its brief");
    expect(body).toContain("11:00-12:00 Acme review");
    expect(body).not.toContain("Bravo");
  });

  test("the days are those of the zone of the account", async () => {
    // fourteen hours ahead of UTC, eleven of Moscow: the afternoon of Moscow is tomorrow there
    await api.admin.query(`UPDATE "user" SET timezone = 'Pacific/Kiritimati' WHERE id = $1`, [
      sam.userId,
    ]);
    const calendarId = await defaultCalendar(sam);
    const there = new Intl.DateTimeFormat("sv-SE", { timeZone: "Pacific/Kiritimati" }).format(
      new Date(),
    );
    await event(sam, calendarId, "Bravo island", {
      start: `${there}T12:00`,
      end: `${there}T13:00`,
      timeZone: "Pacific/Kiritimati",
    });
    await api.admin.query(
      "DELETE FROM scheduled_fire WHERE user_id = $1 AND key = 'brief.morning'",
      [sam.userId],
    );
    const body = await brief(sam, "morning");
    expect(body).toContain("• 12:00-13:00 Bravo island");
  });
});
