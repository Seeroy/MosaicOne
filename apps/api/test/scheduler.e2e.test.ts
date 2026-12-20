import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createScopedClient, runAsSystem } from "@mosaic/core";
import {
  cancel,
  claimUndelivered,
  markDelivered,
  schedule,
  SchedulerInputError,
  status,
  tick,
} from "@mosaic/scheduler";
import { type ApiHarness, OWNER_TELEGRAM_ID, startApi, signIn } from "./harness.ts";

let api: ApiHarness;
let prisma: ReturnType<typeof createScopedClient>;
let userId = "";

const Z = "Europe/Moscow";
const minutes = (n: number): number => n * 60_000;

beforeAll(async () => {
  api = await startApi();
  prisma = createScopedClient(api.databaseUrl);
  // the owner exists once someone signed in
  await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await api?.stop();
}, 60_000);

const put = (key: string, at: string, extra: { rrule?: string; title?: string } = {}) =>
  runAsSystem(() =>
    schedule(prisma, {
      userId,
      source: "mod:test",
      key,
      at,
      timeZone: Z,
      title: extra.title ?? key,
      ...extra,
    }),
  );
const notes = async (title: string) =>
  api.admin
    .query("SELECT title, body FROM notification WHERE title = $1 ORDER BY created_at", [title])
    .then((result) => result.rows);

describe("the scheduler", () => {
  test("a due row fires once: the notification, the done mark and a second tick that finds nothing", async () => {
    const fireAt = await put("once", "2026-12-03T10:00", { title: "Call the plumber" });
    expect(fireAt.toISOString()).toBe("2026-12-03T07:00:00.000Z");

    // not due yet
    expect(await tick(prisma, new Date(fireAt.getTime() - minutes(1)))).toBe(0);
    expect(await tick(prisma, new Date(fireAt.getTime() + 1_000))).toBe(1);
    expect(await tick(prisma, new Date(fireAt.getTime() + 2_000))).toBe(0);
    expect(await notes("Call the plumber")).toHaveLength(1);
    const state = (await status(prisma, { userId, source: "mod:test", keys: ["once"] })).get(
      "once",
    );
    expect(state?.done).toBe(true);
  });

  test("two coordinators at the same moment do not fire the same row twice", async () => {
    const fireAt = await put("race", "2026-12-04T10:00", { title: "Race" });
    const now = new Date(fireAt.getTime() + 1_000);
    const made = await Promise.all([tick(prisma, now), tick(prisma, now), tick(prisma, now)]);
    expect(made.reduce((sum, count) => sum + count, 0)).toBe(1);
    expect(await notes("Race")).toHaveLength(1);
  });

  test("late within twelve hours is delivered with a note; beyond it only the digest is made", async () => {
    const fireAt = await put("late", "2026-12-05T10:00", { title: "Late one" });
    await tick(prisma, new Date(fireAt.getTime() + minutes(30)));
    expect((await notes("Late one"))[0]?.body).toContain("опоздало на 30 мин");

    const a = await put("old-a", "2026-12-06T10:00", { title: "Old A" });
    await put("old-b", "2026-12-06T10:30", { title: "Old B" });
    await tick(prisma, new Date(a.getTime() + 13 * 60 * minutes(1)));
    expect(await notes("Old A")).toHaveLength(0);
    const digest = await api.admin.query(
      "SELECT title, body FROM notification WHERE title LIKE 'Пропущено%'",
    );
    expect(digest.rows).toHaveLength(1);
    expect(String(digest.rows[0]?.title)).toContain("2");
    expect(String(digest.rows[0]?.body)).toContain("Old A");
  });

  test("a repeat moves to its next day and skips the days that were missed", async () => {
    const first = await put("daily", "2026-12-07T09:00", { rrule: "FREQ=DAILY", title: "Daily" });
    // three days later: one notification for today's fire, next is the following morning, not three catch-ups
    const now = new Date(first.getTime() + 3 * 24 * 60 * minutes(1) + minutes(5));
    await tick(prisma, now);
    const state = (await status(prisma, { userId, source: "mod:test", keys: ["daily"] })).get(
      "daily",
    );
    expect(state?.done).toBe(false);
    expect(state?.fireAt.toISOString()).toBe("2026-12-11T06:00:00.000Z");
  });

  test("scheduling a key again moves it; cancel removes it; bad input is refused with a clear error", async () => {
    await put("move", "2026-12-08T10:00");
    const moved = await put("move", "2026-12-09T10:00");
    expect(
      (await status(prisma, { userId, source: "mod:test", keys: ["move"] })).get("move")?.fireAt,
    ).toEqual(moved);
    expect(await cancel(prisma, { userId, source: "mod:test", key: "move" })).toBe(true);
    expect(await cancel(prisma, { userId, source: "mod:test", key: "move" })).toBe(false);
    await expect(put("bad", "tomorrow")).rejects.toBeInstanceOf(SchedulerInputError);
    await expect(put("bad", "2026-12-08T10:00", { rrule: "FREQ=HOURLY" })).rejects.toBeInstanceOf(
      SchedulerInputError,
    );
  });

  test("delivery: a notification is claimed with a counted attempt, marked once, and stops after five tries", async () => {
    await api.admin.query("UPDATE notification SET delivered_at = now()");
    await api.admin.query(
      "INSERT INTO notification (user_id, source, title) VALUES ($1, 'core', 'Hello'), ($1, 'core', 'Broken')",
      [userId],
    );
    const claimed = await claimUndelivered(prisma);
    expect(claimed.map((row) => row.title).toSorted()).toEqual(["Broken", "Hello"]);
    expect(claimed[0]?.telegramId).toBe(OWNER_TELEGRAM_ID);
    const hello = claimed.find((row) => row.title === "Hello");
    await markDelivered(prisma, hello?.id ?? "");
    // "Broken" is offered again until it has used its attempts
    for (let i = 0; i < 4; i += 1)
      expect((await claimUndelivered(prisma)).map((row) => row.title)).toEqual(["Broken"]);
    expect(await claimUndelivered(prisma)).toEqual([]);
  });

  test("quiet hours and focus hold Telegram back without spending attempts; critical ones go through", async () => {
    await api.admin.query("DELETE FROM notification");
    await api.admin.query(
      "INSERT INTO notification_setting (user_id, quiet_enabled, quiet_from, quiet_to, updated_at) VALUES ($1, true, '22:00', '08:00', now())",
      [userId],
    );
    await api.admin.query(
      "INSERT INTO notification (user_id, source, title, critical, created_at) VALUES ($1, 'core', 'Calm', false, '2026-12-10T19:00:00Z'), ($1, 'core', 'Urgent', true, '2026-12-10T19:00:00Z')",
      [userId],
    );
    // 23:00 in Moscow: only the critical one
    const night = await claimUndelivered(prisma, new Date("2026-12-10T20:00:00Z"));
    expect(night.map((row) => row.title)).toEqual(["Urgent"]);
    await markDelivered(prisma, night[0]?.id ?? "");
    // 09:30 the next morning: the held one is delivered, and its attempt counter was not touched while it waited
    const morning = await claimUndelivered(prisma, new Date("2026-12-11T06:30:00Z"));
    expect(morning.map((row) => row.title)).toEqual(["Calm"]);
    const attempts = await api.admin.query(
      "SELECT attempts FROM notification WHERE title = 'Calm'",
    );
    expect(attempts.rows[0]?.attempts).toBe(1);

    // focus mode holds even in the daytime
    await api.admin.query(
      "UPDATE notification SET delivered_at = NULL, attempts = 0 WHERE title = 'Calm'",
    );
    await api.admin.query("UPDATE notification_setting SET focus_until = '2026-12-11T08:00:00Z'");
    expect(await claimUndelivered(prisma, new Date("2026-12-11T07:00:00Z"))).toEqual([]);
    expect(
      (await claimUndelivered(prisma, new Date("2026-12-11T08:30:00Z"))).map((row) => row.title),
    ).toEqual(["Calm"]);
  });

  test("an urgent row passes quiet hours and focus, and is one of those a fallback channel takes", async () => {
    await api.admin.query("DELETE FROM notification");
    await api.admin.query(
      "UPDATE notification_setting SET quiet_enabled = true, focus_until = '2027-02-01T00:00:00Z'",
    );
    const fireAt = await runAsSystem(() =>
      schedule(prisma, {
        userId,
        source: "mod:test",
        key: "urgent",
        at: "2027-01-12T23:00",
        timeZone: Z,
        title: "Asked for",
        urgent: true,
      }),
    );
    await put("calm", "2027-01-12T23:00", { title: "Can wait" });
    const now = new Date(fireAt.getTime() + 1_000);
    await tick(prisma, now);
    await api.admin.query("UPDATE notification SET created_at = $1", [now]);
    const claimed = await claimUndelivered(prisma, now, { pressingOnly: true });
    expect(claimed.map((row) => [row.title, row.urgent, row.critical])).toEqual([
      ["Asked for", true, false],
    ]);
    expect(await claimUndelivered(prisma, now)).toHaveLength(1);
  });

  test("a weekday row skips the days off, also one it was placed on before", async () => {
    const weekdays = (key: string, skipHolidays: boolean) =>
      runAsSystem(() =>
        schedule(prisma, {
          userId,
          source: "mod:test",
          key,
          // 4 November 2026 is a holiday
          at: "2026-11-04T10:00",
          timeZone: Z,
          rrule: "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR",
          title: key,
          skipHolidays,
        }),
      );
    expect((await weekdays("Skipping", true)).toISOString()).toBe("2026-11-05T07:00:00.000Z");
    const plain = await weekdays("Switched", false);
    expect(plain.toISOString()).toBe("2026-11-04T07:00:00.000Z");
    await api.admin.query("UPDATE scheduled_fire SET skip_holidays = true WHERE key = 'Switched'");
    await tick(prisma, new Date(plain.getTime() + 1_000));
    expect(await notes("Switched")).toHaveLength(0);
    const state = (await status(prisma, { userId, source: "mod:test", keys: ["Switched"] })).get(
      "Switched",
    );
    expect(state?.fireAt.toISOString()).toBe("2026-11-05T07:00:00.000Z");
    expect(state?.lastFiredAt).toBeNull();
  });
});
