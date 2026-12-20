import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import {
  apiCall,
  type ApiHarness,
  OWNER_TELEGRAM_ID,
  postUpdate,
  signIn,
  startApi,
} from "./harness.ts";

setDefaultTimeout(60_000);

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";
let main = "";
const OWNER = Number(OWNER_TELEGRAM_ID);
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));

const Id = z.object({ id: z.string() });
const Sent = z.object({ messageId: z.string(), runId: z.string() });
const History = z.object({
  talk: z.object({ currentPartId: z.string().nullable() }).nullable(),
  messages: z.array(z.object({ id: z.string(), text: z.string(), partId: z.string().nullable() })),
});

const call = apiCall(
  () => api.base,
  () => cookie,
);

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  fake.route("/models", { data: [{ id: "model-a" }] });
  const provider = Id.parse(
    await (
      await call("POST", "/api/ai/providers", {
        kind: "custom",
        name: "Local",
        baseUrl: fake.url,
        apiKey: "sk-owner-secret-key-123",
      })
    ).json(),
  );
  await call("PUT", "/api/ai/roles/chat", { providerId: provider.id, model: "model-a" });
  main = Id.parse(await (await call("GET", "/api/conversations/main")).json()).id;
}, 180_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

async function until(condition: () => Promise<boolean>, what: string): Promise<void> {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    if (await condition()) return;
    await Bun.sleep(50);
  }
  throw new Error(`timed out waiting for ${what}`);
}

const idle = () =>
  until(async () => {
    const busy = await api.admin.query(
      "SELECT count(*)::int AS n FROM agent_run WHERE status IN ('queued', 'running')",
    );
    return busy.rows[0]?.n === 0;
  }, "the runs to end");

async function say(text: string) {
  const response = await call("POST", `/api/conversations/${main}/messages`, { text });
  expect(response.status).toBe(202);
  const sent = Sent.parse(await response.json());
  await idle();
  return sent;
}

const history = async () =>
  History.parse(await (await call("GET", `/api/conversations/${main}/messages`)).json());

const partOf = async (messageId: string) =>
  (await history()).messages.find((message) => message.id === messageId)?.partId;

/** What the model was given for the last answer */
const lastPrompt = (): string => JSON.stringify(fake.requests.at(-1)?.body);

/** Everything said so far happened this many hours earlier */
async function passes(hours: number): Promise<void> {
  const back = `- interval '${hours} hours'`;
  await api.admin.query(`UPDATE message SET created_at = created_at ${back}`);
  await api.admin.query(`UPDATE agent_run SET created_at = created_at ${back}`);
  await api.admin.query(`UPDATE tool_call SET created_at = created_at ${back}`);
  await api.admin.query(`UPDATE conversation SET part_since = part_since ${back}`);
}

let updateId = 1000;
async function fromTelegram(body: string, replyTo?: number): Promise<number> {
  updateId += 1;
  const chat = { id: OWNER, type: "private", first_name: "Alex" };
  const from = { id: OWNER, is_bot: false, first_name: "Alex" };
  await postUpdate(api, SECRET, {
    update_id: updateId,
    message: {
      message_id: updateId,
      date: 0,
      chat,
      from,
      text: body,
      ...(body.startsWith("/") && {
        entities: [{ type: "bot_command", offset: 0, length: body.length }],
      }),
      ...(replyTo !== undefined && {
        reply_to_message: { message_id: replyTo, date: 0, chat, from, text: "earlier" },
      }),
    },
  });
  return updateId;
}

/** The exchange is over and a reply to the owner's message can be followed */
async function answered(messageId: number): Promise<void> {
  await until(async () => {
    const found = await api.admin.query(
      "SELECT count(*)::int AS n FROM telegram_run_message WHERE message_id = $1",
      [messageId],
    );
    return found.rows[0]?.n === 1;
  }, "the reply link");
  await idle();
}

const event = (start: string) => ({
  name: "calendar_create_event",
  args: { title: "Dentist", start },
});

describe("parts of the main conversation", () => {
  test("after a long silence the prompt starts afresh and the new part can be joined back", async () => {
    fake.script({ text: "noted" });
    const first = await say("the zeppelin leaves at noon");
    await passes(11);
    fake.script({ text: "sure" });
    const second = await say("what is for dinner");
    const partId = await partOf(second.messageId);
    expect(partId).toEqual(expect.any(String));
    expect(await partOf(first.messageId)).toBeNull();
    expect((await history()).talk?.currentPartId).toBe(partId ?? "");
    expect(lastPrompt()).not.toContain("zeppelin");
    expect(lastPrompt()).toContain("read_earlier_talk");

    const joined = await call("POST", `/api/conversations/${main}/parts/${partId}/rejoin`);
    expect(joined.status).toBe(204);
    expect(await partOf(second.messageId)).toBeNull();
    fake.script({ text: "yes" });
    await say("and when was that?");
    expect(lastPrompt()).toContain("zeppelin");
    expect(lastPrompt()).not.toContain("read_earlier_talk");
  });

  test("a new part by hand, and continuing from a message brings its talk back", async () => {
    const raised = await call("PUT", `/api/conversations/${main}/confirmation`, { level: "auto" });
    expect(raised.status).toBeLessThan(300);
    const started = await call("POST", `/api/conversations/${main}/parts`);
    expect(await started.json()).toMatchObject({ started: true });
    const level = await api.admin.query(
      "SELECT confirmation_level FROM conversation WHERE id = $1",
      [main],
    );
    expect(level.rows[0]?.confirmation_level).toBe("ask");
    const again = await call("POST", `/api/conversations/${main}/parts`);
    expect(await again.json()).toMatchObject({ started: false });
    fake.script({ text: "hello" });
    const fresh = await say("a walrus appears");
    expect(lastPrompt()).not.toContain("zeppelin");

    const old = (await history()).messages.find((row) => row.text.includes("zeppelin"));
    const continued = await call("POST", `/api/conversations/${main}/parts/continue`, {
      messageId: old?.id,
    });
    expect(await continued.json()).toEqual({ partId: null, moved: true });
    fake.script({ text: "back" });
    const back = await say("where were we");
    expect(await partOf(back.messageId)).toBeNull();
    expect(lastPrompt()).toContain("zeppelin");
    expect(lastPrompt()).not.toContain("walrus");
    expect(await partOf(fresh.messageId)).toEqual(expect.any(String));
  });

  test("a waiting card holds the part, and so does the setting switched off", async () => {
    fake.script(
      { toolCalls: [{ name: "ask_user", args: { question: "Which?", options: ["a", "b"] } }] },
      { text: "waiting" },
    );
    const asked = await say("book something");
    const held = await partOf(asked.messageId);
    await passes(11);
    fake.script({ text: "still here" });
    const next = await say("hm");
    expect(await partOf(next.messageId)).toBe(held ?? null);

    await api.admin.query("UPDATE tool_call SET status = 'declined' WHERE status = 'pending'");
    const off = await call("PUT", "/api/conversations/main/settings", { newPartAfterHours: null });
    expect(off.status).toBe(200);
    await passes(100);
    fake.script({ text: "same" });
    const later = await say("after a week");
    expect(await partOf(later.messageId)).toBe(held ?? null);
    await call("PUT", "/api/conversations/main/settings", { newPartAfterHours: 10 });
  });

  test("a reply in Telegram continues the part of the message it answers", async () => {
    await call("POST", `/api/conversations/${main}/parts`);
    fake.script({ text: "ok" });
    const old = await fromTelegram("my parrot is called Kesha");
    await answered(old);
    await passes(11);
    fake.script({ text: "ok" });
    await answered(await fromTelegram("something else entirely"));
    expect(lastPrompt()).not.toContain("Kesha");
    expect(JSON.stringify(api.telegram.calls)).toContain("pr:");

    fake.script({ text: "yes" });
    await answered(await fromTelegram("what is its name?", old));
    expect(lastPrompt()).toContain("Kesha");
    expect(lastPrompt()).not.toContain("something else entirely");
  });

  test("a reply to a card goes back to its talk and has the call made again", async () => {
    await call("POST", `/api/conversations/${main}/parts`);
    // the words name no group, so the model loads the calendar itself
    fake.script(
      { toolCalls: [{ name: "use_module", args: { modules: ["calendar"] } }] },
      { toolCalls: [event("2030-05-03T10:00")] },
      { text: "Confirm it." },
    );
    await answered(await fromTelegram("put the dentist on friday"));
    const cardMessage = async () =>
      (
        await api.admin.query(
          "SELECT message_id, tool_call_id FROM telegram_run_message WHERE tool_call_id IS NOT NULL ORDER BY id DESC LIMIT 1",
        )
      ).rows[0];
    await until(async () => (await cardMessage()) !== undefined, "the card link");
    const card = await cardMessage();
    await passes(400);
    fake.script({ text: "ok" });
    await answered(await fromTelegram("an unrelated narwhal"));

    fake.script({ toolCalls: [event("2030-05-03T15:00")] }, { text: "Moved." });
    await answered(await fromTelegram("make it three in the afternoon", Number(card?.message_id)));
    const asked = JSON.stringify(fake.requests.at(-2)?.body);
    expect(asked).toContain("put the dentist on friday");
    expect(asked).not.toContain("narwhal");
    expect(asked).toContain("written as a reply to the card of a call of calendar_create_event");
    expect(asked).toContain("Loaded now: calendar");
    const calls = async () =>
      (
        await api.admin.query(
          "SELECT id, status, input->>'start' AS start FROM tool_call WHERE name = 'calendar_create_event' ORDER BY id",
        )
      ).rows;
    await until(async () => (await calls())[0]?.status === "declined", "the old card withdrawn");
    expect((await calls()).map((row) => [row.status, row.start])).toEqual([
      ["declined", "2030-05-03T10:00"],
      ["pending", "2030-05-03T15:00"],
    ]);
    const events = await api.admin.query("SELECT 1 FROM calendar_event WHERE title = 'Dentist'");
    expect(events.rowCount).toBe(0);
    await until(async () => {
      const audit = await api.admin.query(
        "SELECT 1 FROM audit_log WHERE resource_id = $1 AND action LIKE '%declin%'",
        [card?.tool_call_id],
      );
      return (audit.rowCount ?? 0) > 0;
    }, "the audit entry");

    // an answer without a new call leaves the card waiting
    const next = async (): Promise<string> =>
      String((await calls()).find((row) => row.status === "pending")?.id);
    const waiting = await next();
    await until(async () => (await cardMessage())?.tool_call_id === waiting, "the new card link");
    fake.script({ text: "It is on friday." });
    await answered(
      await fromTelegram("which day is that?", Number((await cardMessage())?.message_id)),
    );
    expect(await next()).toBe(waiting);
    await api.admin.query("UPDATE tool_call SET status = 'declined' WHERE status = 'pending'");
  });

  test("a reply to a notification goes back to the talk it arrived in", async () => {
    await call("POST", `/api/conversations/${main}/parts`);
    fake.script({ text: "ok" });
    await answered(await fromTelegram("we were choosing a kayak"));
    await api.admin.query(
      `INSERT INTO notification (user_id, source, title, telegram_message_id, delivered_at, created_at)
       SELECT user_id, 'core', 'Reminder', 987654, now(), now() FROM conversation WHERE id = $1`,
      [main],
    );
    await Bun.sleep(20);
    await call("POST", `/api/conversations/${main}/parts`);
    fake.script({ text: "ok" });
    await answered(await fromTelegram("an unrelated walrus"));

    fake.script({ text: "yes" });
    await answered(await fromTelegram("and which one did I like?", 987654));
    expect(lastPrompt()).toContain("kayak");
    expect(lastPrompt()).not.toContain("unrelated walrus");

    // from a chat of /new a reply to something said in the main conversation leads back to it
    fake.script({ text: "ok" });
    const kept = await fromTelegram("the paddle is yellow");
    await answered(kept);
    await fromTelegram("/new");
    api.telegram.clear();
    fake.script({ text: "ok" });
    await fromTelegram("what colour was it?", kept);
    await until(
      async () => lastPrompt().includes("what colour was it?"),
      "the answer in the main conversation",
    );
    await idle();
    expect(lastPrompt()).toContain("the paddle is yellow");
    expect(JSON.stringify(api.telegram.calls)).toContain("Это снова главный разговор");
  });

  test("deleting a period takes the parts it empties and leaves the one being talked in", async () => {
    await idle();
    const response = await call("POST", "/api/data/delete", {
      scope: "period",
      before: new Date().toISOString(),
      confirm: "delete",
    });
    expect(response.status).toBe(200);
    const left = await api.admin.query(
      "SELECT p.id, p.previous_id, c.part_id FROM conversation_part p JOIN conversation c ON c.id = p.conversation_id",
    );
    expect(left.rows).toHaveLength(left.rows[0]?.part_id === null ? 0 : 1);
    for (const row of left.rows) expect(row).toMatchObject({ id: row.part_id, previous_id: null });
  });
});
