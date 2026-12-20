import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { coreToolHost } from "@mosaic/agent";
import { createCalendarTools } from "@mosaic/calendar";
import { createScopedClient, runAsSystem } from "@mosaic/core";
import { tick } from "@mosaic/scheduler";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, json, signIn } from "./harness.ts";

let api: ApiHarness;
let prisma: ReturnType<typeof createScopedClient>;
let cookie = "";
let userId = "";

const Z = "Europe/Moscow";

beforeAll(async () => {
  api = await startApi();
  prisma = createScopedClient(api.databaseUrl);
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await api?.stop();
}, 60_000);

const call = apiCall(
  () => api.base,
  () => cookie,
);

const Calendar = z.object({ id: z.string(), name: z.string(), isDefault: z.boolean() });
const Event = z.object({
  id: z.string(),
  calendarId: z.string(),
  title: z.string(),
  allDay: z.boolean(),
  start: z.string(),
  end: z.string(),
  rrule: z.string().nullable(),
  reminders: z.array(z.number()),
  exceptions: z.array(z.object({ originalLocal: z.string(), kind: z.string() })),
});
const Occurrence = z.object({
  key: z.string(),
  eventId: z.string(),
  title: z.string(),
  start: z.string(),
  end: z.string(),
  allDay: z.boolean(),
  recurrenceId: z.string().nullable(),
  modified: z.boolean(),
});
const Occurrences = z.object({ events: z.array(Occurrence) });

// days on the owner's wall clock, the last one inclusive
const between = async (from: string, to: string) =>
  (
    await json(
      await call("GET", `/api/calendar/events?from=${from.slice(0, 10)}&to=${to.slice(0, 10)}`),
      Occurrences,
    )
  ).events;

const newEvent = (overrides: Record<string, unknown> = {}) => ({
  title: "Standup",
  start: "2030-03-04T10:00",
  end: "2030-03-04T10:30",
  timeZone: Z,
  ...overrides,
});

async function createEvent(overrides: Record<string, unknown> = {}) {
  const response = await call("POST", "/api/calendar/events", newEvent(overrides));
  expect(response.status).toBe(201);
  return json(response, Event);
}

describe("calendars", () => {
  test("the first call makes a default calendar, and the last calendar cannot be deleted", async () => {
    const first = await json(
      await call("GET", "/api/calendar/calendars"),
      z.object({ calendars: z.array(Calendar) }),
    );
    expect(first.calendars).toHaveLength(1);
    expect(first.calendars[0]?.isDefault).toBe(true);

    const refused = await call("DELETE", `/api/calendar/calendars/${first.calendars[0]?.id}`);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ code: "CALENDAR_LAST_ONE" });

    const work = await json(
      await call("POST", "/api/calendar/calendars", {
        name: "Work",
        color: "sky",
        isDefault: true,
      }),
      Calendar,
    );
    expect(work.isDefault).toBe(true);
    const all = await json(
      await call("GET", "/api/calendar/calendars"),
      z.object({ calendars: z.array(Calendar) }),
    );
    // the default flag moved, it did not double
    expect(all.calendars.filter((calendar) => calendar.isDefault)).toHaveLength(1);

    // a new event without a calendar lands in the default one
    const event = await createEvent({ title: "Default lands in Work" });
    expect(event.calendarId).toBe(work.id);

    // deleting the default hands the flag over and takes its events with it
    expect((await call("DELETE", `/api/calendar/calendars/${work.id}`)).status).toBe(204);
    const left = await json(
      await call("GET", "/api/calendar/calendars"),
      z.object({ calendars: z.array(Calendar) }),
    );
    expect(left.calendars).toHaveLength(1);
    expect(left.calendars[0]?.isDefault).toBe(true);
    expect((await call("GET", `/api/calendar/events/${event.id}`)).status).toBe(404);
  });
});

describe("events", () => {
  test("a timed event, an all-day one and a multi-day one show in the period they touch", async () => {
    await createEvent({ title: "Dentist", start: "2030-04-02T09:00", end: "2030-04-02T10:00" });
    await createEvent({ title: "Holiday", allDay: true, start: "2030-04-05", end: "2030-04-07" });

    const week = await between("2030-04-01T00:00", "2030-04-08T00:00");
    expect(week.map((item) => item.title)).toEqual(["Dentist", "Holiday"]);
    const holiday = week.find((item) => item.title === "Holiday");
    // an all-day event is stated by dates, the last day inclusive
    expect(holiday).toMatchObject({ allDay: true, start: "2030-04-05", end: "2030-04-07" });

    expect(await between("2030-04-07T00:00", "2030-04-08T00:00")).toHaveLength(1);
    expect(await between("2030-04-08T00:00", "2030-04-09T00:00")).toHaveLength(0);
  });

  test("a wrong time is a field error, not a stored event", async () => {
    const backwards = await call(
      "POST",
      "/api/calendar/events",
      newEvent({ start: "2030-03-04T11:00", end: "2030-03-04T10:00" }),
    );
    expect(backwards.status).toBe(400);
    expect(await backwards.json()).toMatchObject({
      code: "VALIDATION_FAILED",
      errors: [{ path: "end" }],
    });
    const rule = await call("POST", "/api/calendar/events", newEvent({ rrule: "FREQ=HOURLY" }));
    expect(rule.status).toBe(400);
    expect(
      (await call("POST", "/api/calendar/events", newEvent({ timeZone: "Mars/Base" }))).status,
    ).toBe(400);
    expect(
      (await call("POST", "/api/calendar/events", newEvent({ calendarId: crypto.randomUUID() })))
        .status,
    ).toBe(400);
    // a period that is too long is refused with its own code
    const wide = await call("GET", "/api/calendar/events?from=2030-01-01&to=2032-01-01");
    expect(wide.status).toBe(400);
    expect(await wide.json()).toMatchObject({ code: "CALENDAR_RANGE_TOO_WIDE" });
  });

  test("a series: one occurrence deleted, one moved, the series changed afterwards drops both", async () => {
    const series = await createEvent({
      title: "Daily sync",
      start: "2030-05-06T10:00",
      end: "2030-05-06T10:30",
      rrule: "FREQ=DAILY;COUNT=5",
    });
    expect(await between("2030-05-06T00:00", "2030-05-12T00:00")).toHaveLength(5);

    expect(
      (
        await call(
          "DELETE",
          `/api/calendar/events/${series.id}?scope=this&occurrence=2030-05-07T10:00`,
        )
      ).status,
    ).toBe(204);
    const moved = await call("PATCH", `/api/calendar/events/${series.id}`, {
      scope: "this",
      occurrence: "2030-05-08T10:00",
      title: "Sync (late)",
      start: "2030-05-08T16:00",
      end: "2030-05-08T16:30",
    });
    expect(moved.status).toBe(200);

    const items = await between("2030-05-06T00:00", "2030-05-12T00:00");
    expect(items.map((item) => item.start)).toEqual([
      "2030-05-06T10:00",
      "2030-05-08T16:00",
      "2030-05-09T10:00",
      "2030-05-10T10:00",
    ]);
    const late = items.find((item) => item.title === "Sync (late)");
    expect(late).toMatchObject({ modified: true, recurrenceId: "2030-05-08T10:00" });

    // a made-up occurrence is not an exception
    const made = await call(
      "DELETE",
      `/api/calendar/events/${series.id}?scope=this&occurrence=2030-05-20T10:00`,
    );
    expect(made.status).toBe(404);

    // moving the whole series makes the single changes meaningless, so they go
    const shifted = await json(
      await call("PATCH", `/api/calendar/events/${series.id}`, {
        start: "2030-05-06T11:00",
        end: "2030-05-06T11:30",
      }),
      Event,
    );
    expect(shifted.exceptions).toEqual([]);
    expect(
      (await between("2030-05-06T00:00", "2030-05-12T00:00")).map((item) => item.start),
    ).toEqual([
      "2030-05-06T11:00",
      "2030-05-07T11:00",
      "2030-05-08T11:00",
      "2030-05-09T11:00",
      "2030-05-10T11:00",
    ]);

    expect((await call("DELETE", `/api/calendar/events/${series.id}`)).status).toBe(204);
    expect(await between("2030-05-06T00:00", "2030-05-12T00:00")).toHaveLength(0);
  });

  test("a person's own change is in the audit log", async () => {
    const trail = await api.admin.query(
      "SELECT count(*)::int AS n FROM audit_log WHERE action LIKE 'calendar.event.%'",
    );
    expect(trail.rows[0]?.n).toBeGreaterThan(0);
  });
});

describe("reminders", () => {
  test("a repeating event reminds before each occurrence, skips a deleted one, and goes with the event", async () => {
    const event = await createEvent({
      title: "Reminded sync",
      start: "2030-06-03T10:00",
      end: "2030-06-03T10:30",
      rrule: "FREQ=DAILY;COUNT=4",
      reminders: [15],
    });
    const rows = await api.admin.query(
      "SELECT key, fire_at, exdates FROM scheduled_fire WHERE source = 'calendar' AND key LIKE $1",
      [`${event.id}:%`],
    );
    expect(rows.rows).toHaveLength(1);
    // 10:00 in Moscow is 07:00Z, so 15 minutes before is 06:45Z
    expect(new Date(rows.rows[0]?.fire_at).toISOString()).toBe("2030-06-03T06:45:00.000Z");

    await call("DELETE", `/api/calendar/events/${event.id}?scope=this&occurrence=2030-06-04T10:00`);
    const skipped = await api.admin.query("SELECT exdates FROM scheduled_fire WHERE key = $1", [
      `${event.id}:15`,
    ]);
    expect(skipped.rows[0]?.exdates).toEqual(["2030-06-04T09:45"]);

    const note = async (): Promise<number> =>
      (
        await api.admin.query(
          "SELECT count(*)::int AS n FROM notification WHERE title = 'Reminded sync'",
        )
      ).rows[0]?.n;
    await tick(prisma, new Date("2030-06-03T07:00:00Z"));
    expect(await note()).toBe(1);
    // the fourth of June was deleted: nothing comes due, and the next fire is the fifth
    await tick(prisma, new Date("2030-06-04T07:00:00Z"));
    expect(await note()).toBe(1);
    await tick(prisma, new Date("2030-06-05T07:00:00Z"));
    expect(await note()).toBe(2);

    // the automations registry does not list the reminders of events
    const automations = await json(
      await call("GET", "/api/automations"),
      z.object({ automations: z.array(z.object({ source: z.string() })) }),
    );
    expect(automations.automations.map((row) => row.source)).not.toContain("calendar");

    expect((await call("DELETE", `/api/calendar/events/${event.id}`)).status).toBe(204);
    const gone = await api.admin.query(
      "SELECT count(*)::int AS n FROM scheduled_fire WHERE key LIKE $1",
      [`${event.id}:%`],
    );
    expect(gone.rows[0]?.n).toBe(0);
  });

  test("a single event in the past gets no reminder, and a moved reminder follows the event", async () => {
    const past = await createEvent({
      start: "2020-01-01T10:00",
      end: "2020-01-01T11:00",
      reminders: [10],
    });
    const none = await api.admin.query(
      "SELECT count(*)::int AS n FROM scheduled_fire WHERE key LIKE $1",
      [`${past.id}:%`],
    );
    expect(none.rows[0]?.n).toBe(0);

    const single = await createEvent({
      start: "2030-07-01T10:00",
      end: "2030-07-01T11:00",
      reminders: [60],
    });
    await call("PATCH", `/api/calendar/events/${single.id}`, {
      start: "2030-07-02T12:00",
      end: "2030-07-02T13:00",
    });
    const moved = await api.admin.query("SELECT fire_at FROM scheduled_fire WHERE key = $1", [
      `${single.id}:60`,
    ]);
    // 11:00 in Moscow on the second
    expect(new Date(moved.rows[0]?.fire_at).toISOString()).toBe("2030-07-02T08:00:00.000Z");
  });
});

describe("settings", () => {
  test("defaults until something is saved, then what was saved", async () => {
    const Settings = z
      .object({
        timeZone: z.string(),
        settings: z.object({
          weekStart: z.number(),
          density: z.string(),
          dayStartHour: z.number(),
          defaultReminderMinutes: z.number().nullable(),
        }),
      })
      .transform((view) => ({ timeZone: view.timeZone, ...view.settings }));
    const initial = await json(await call("GET", "/api/calendar/settings"), Settings);
    expect(initial).toMatchObject({
      timeZone: Z,
      weekStart: 1,
      density: "normal",
      dayStartHour: 7,
    });

    const saved = await call("PUT", "/api/calendar/settings", {
      weekStart: 0,
      density: "compact",
      dayStartHour: 8,
      dayEndHour: 20,
      showWeekends: false,
    });
    expect(saved.status).toBe(200);
    expect(await json(await call("GET", "/api/calendar/settings"), Settings)).toMatchObject({
      weekStart: 0,
      density: "compact",
      dayStartHour: 8,
    });
    const wrong = await call("PUT", "/api/calendar/settings", { dayStartHour: 12, dayEndHour: 9 });
    expect(wrong.status).toBe(400);
  });
});

const tools = () => coreToolHost(createCalendarTools(prisma));
const context = () => ({ userId, locale: "ru", timeZone: Z });

describe("agent tools", () => {
  test("reading is immediate and finds free time around busy events", async () => {
    await createEvent({ title: "Block A", start: "2030-08-05T09:00", end: "2030-08-05T12:00" });
    await createEvent({ title: "Block B", start: "2030-08-05T13:00", end: "2030-08-05T17:30" });
    const result = z
      .object({ slots: z.array(z.object({ start: z.string(), minutes: z.number() })) })
      .parse(
        await runAsSystem(() =>
          tools().run(
            "calendar_find_free",
            { from: "2030-08-05", to: "2030-08-05", minutes: 45, limit: 5 },
            context(),
          ),
        ),
      );
    // free are 12:00-13:00 and 17:30-18:00, only the first holds 45 minutes
    expect(result.slots.map((slot) => slot.minutes)).toEqual([60]);

    const listed = z
      .object({ events: z.array(z.object({ title: z.string(), eventId: z.string() })) })
      .parse(
        await runAsSystem(() =>
          tools().run("calendar_list", { from: "2030-08-05", to: "2030-08-05" }, context()),
        ),
      );
    expect(listed.events.map((item) => item.title)).toEqual(["Block A", "Block B"]);
  });

  test("a write has a card that names the clash, and runs only when called", async () => {
    const input = {
      title: "Lunch",
      start: "2030-08-05T11:00",
      durationMinutes: 60,
      reminders: [10],
    };
    const card = await runAsSystem(() =>
      tools().preview("calendar_create_event", input, context()),
    );
    expect(card?.kind).toBe("properties");
    const rows = card?.kind === "properties" ? card.rows : [];
    expect(rows.find((row) => row.label === "Пересекается с")?.value).toBe("Block A");

    const made = z
      .object({ eventId: z.string() })
      .parse(await runAsSystem(() => tools().run("calendar_create_event", input, context())));
    const stored = await json(await call("GET", `/api/calendar/events/${made.eventId}`), Event);
    expect(stored).toMatchObject({
      title: "Lunch",
      start: "2030-08-05T11:00",
      end: "2030-08-05T12:00",
      reminders: [10],
    });

    const unsaid = { title: "Dentist", start: "2030-08-06T12:00:00+03:00" };
    const usual = z
      .object({ eventId: z.string(), reminderMinutesBefore: z.array(z.number()) })
      .parse(await runAsSystem(() => tools().run("calendar_create_event", unsaid, context())));
    expect(usual.reminderMinutesBefore).toEqual([10]);
    expect(
      await json(await call("GET", `/api/calendar/events/${usual.eventId}`), Event),
    ).toMatchObject({ start: "2030-08-06T12:00", end: "2030-08-06T13:00", reminders: [10] });

    const allDay = { title: "Holiday", start: "2030-08-07", allDay: true };
    const day = await runAsSystem(() =>
      tools().preview("calendar_create_event", allDay, context()),
    );
    expect(day?.kind === "properties" ? day.rows : []).toContainEqual({
      label: "Напомнить",
      value: "в тот же день в 09:00",
    });

    const pending = { title: "Pending dentist", start: "2030-08-08T12:00" };
    const preview = await runAsSystem(() =>
      tools().preview("calendar_create_event", pending, context()),
    );
    const pin = preview?.kind === "properties" ? preview.pin : undefined;
    expect(pin).toBeString();
    const putReminder = (minutes: number) =>
      call("PUT", "/api/calendar/settings", { defaultReminderMinutes: minutes });
    expect((await putReminder(30)).status).toBe(200);
    try {
      await expect(
        runAsSystem(() => tools().run("calendar_create_event", pending, { ...context(), pin })),
      ).rejects.toThrow();
      expect(await between("2030-08-08", "2030-08-08")).toHaveLength(0);
    } finally {
      expect((await putReminder(10)).status).toBe(200);
    }

    const spec = tools().find("calendar_delete_event");
    expect(spec?.kind).toBe("destructive");
    await runAsSystem(() =>
      tools().run("calendar_delete_event", { eventId: made.eventId }, context()),
    );
    expect((await call("GET", `/api/calendar/events/${made.eventId}`)).status).toBe(404);
  });
});
