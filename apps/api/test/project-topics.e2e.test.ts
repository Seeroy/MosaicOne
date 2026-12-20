import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import { textOf } from "@mosaic/telegram/testing";
import {
  apiCall,
  type ApiHarness,
  OWNER_TELEGRAM_ID,
  postUpdate,
  signIn,
  startApi,
  until,
} from "./harness.ts";

setDefaultTimeout(60_000);

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";
let projectId = "";
let threadId = 0;
const OWNER = Number(OWNER_TELEGRAM_ID);
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));

const Id = z.object({ id: z.string() });
const Project = z.object({ id: z.string(), telegramTopic: z.boolean() });
const Detail = z.object({ chats: z.array(Id) });
const Problem = z.object({ code: z.string() });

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
  projectId = Id.parse(
    await (
      await call("POST", "/api/projects", { title: "Garden", instruction: "Answer about Acme" })
    ).json(),
  ).id;
}, 180_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

const sent = (text: string) =>
  api.telegram.calls.filter(
    (made) =>
      ["sendMessage", "sendRichMessage", "editMessageText"].includes(made.method) &&
      textOf(made.payload).includes(text),
  );

let updateId = 2000;
/** A message of the owner inside the topic: Telegram marks it a reply to the start of the topic */
async function inTopic(text: string, service?: Record<string, unknown>): Promise<void> {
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
      ...(service ?? { text }),
      message_thread_id: threadId,
      is_topic_message: true,
      reply_to_message: { message_id: threadId, date: 0, chat, from },
      ...(text.startsWith("/") && {
        entities: [{ type: "bot_command", offset: 0, length: text.length }],
      }),
    },
  });
}

const chats = async () =>
  Detail.parse(await (await call("GET", `/api/projects/${projectId}`)).json()).chats;

describe("the Telegram topic of a project", () => {
  test("needs topics turned on for the bot", async () => {
    const refused = await call("POST", `/api/projects/${projectId}/topic`);
    expect(refused.status).toBe(409);
    expect(Problem.parse(await refused.json()).code).toBe("TELEGRAM_TOPICS_OFF");
  });

  test("is created once, with a first message inside it", async () => {
    api.telegram.topics(true);
    const opened = await call("POST", `/api/projects/${projectId}/topic`);
    expect(opened.status).toBe(200);
    expect(Project.parse(await opened.json()).telegramTopic).toBe(true);
    expect((await call("POST", `/api/projects/${projectId}/topic`)).status).toBe(200);
    expect(api.telegram.of("createForumTopic")).toHaveLength(1);
    expect(api.telegram.of("createForumTopic")[0]?.payload).toMatchObject({ name: "Garden" });
    const greeting = sent("Garden")[0]?.payload;
    threadId = z.number().parse(greeting?.["message_thread_id"]);
  });

  test("a message there goes to a chat of the project and is answered inside the topic", async () => {
    api.telegram.clear();
    fake.script({ text: "Plant the tulips." });
    await inTopic("What now?");
    await until(() => sent("Plant the tulips.").length > 0, "the answer");
    // the placeholder of the stream and the typing sign are sends too, and none may leave the topic
    const sends = api.telegram.calls.filter((made) => made.method.startsWith("send"));
    expect(sends.length).toBeGreaterThan(0);
    for (const made of sends) expect(made.payload["message_thread_id"]).toBe(threadId);
    expect(JSON.stringify(fake.requests.at(-1)?.body)).toContain("Answer about Acme");
    expect(await chats()).toHaveLength(1);
  });

  test("the next message stays in that chat and /new starts another of the project", async () => {
    await until(async () => {
      const busy = await api.admin.query(
        "SELECT count(*)::int AS n FROM agent_run WHERE status IN ('queued', 'running')",
      );
      return busy.rows[0]?.n === 0;
    }, "the run to end");
    fake.script({ text: "Water them." });
    await inTopic("And then?");
    await until(() => sent("Water them.").length > 0, "the second answer");
    expect(await chats()).toHaveLength(1);
    api.telegram.clear();
    await inTopic("/new");
    await until(() => api.telegram.messages().length > 0, "the reply to /new");
    expect(api.telegram.messages()[0]?.payload["message_thread_id"]).toBe(threadId);
    expect(await chats()).toHaveLength(2);
    api.telegram.clear();
    await inTopic("", { forum_topic_edited: { name: "Garden beds" } });
    await inTopic("/main");
    await until(() => api.telegram.messages().length > 0, "the reply to /main");
    // the renaming of the topic got no answer of its own
    expect(api.telegram.messages()).toHaveLength(1);
    expect(await chats()).toHaveLength(2);
  });

  test("an unlinked topic no longer reaches the project, and both changes are in the audit", async () => {
    expect((await call("DELETE", `/api/projects/${projectId}/topic`)).status).toBe(204);
    api.telegram.clear();
    fake.script({ text: "Outside the project." });
    await inTopic("Still there?");
    await until(() => sent("Outside the project.").length > 0, "the answer outside");
    expect(JSON.stringify(fake.requests.at(-1)?.body)).not.toContain("Answer about Acme");
    expect(await chats()).toHaveLength(2);
    const logged = await api.admin.query(
      "SELECT DISTINCT action FROM audit_log WHERE action LIKE 'project.topic.%' ORDER BY action",
    );
    expect(logged.rows.map((row) => row.action)).toEqual([
      "project.topic.add",
      "project.topic.remove",
    ]);
  });
});
