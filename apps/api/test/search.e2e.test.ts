import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { totpCode, totpStep } from "@mosaic/core";
import { createPrismaClient } from "@mosaic/db";
import { z } from "zod";
import type { TokenPermissions } from "../src/auth/token-scope.ts";
import { type ApiHarness, OWNER_TELEGRAM_ID, startApi, apiCall, signIn } from "./harness.ts";

setDefaultTimeout(30_000);

let api: ApiHarness;
let db: ReturnType<typeof createPrismaClient>;
let cookie = "";
let chatId = "";
let oldMessageId = "";

const Results = z.object({
  groups: z.array(
    z.object({
      source: z.string(),
      hits: z.array(
        z.object({ title: z.string(), snippet: z.string().optional(), path: z.string() }),
      ),
    }),
  ),
});
const History = z.object({
  messages: z.array(z.object({ id: z.string(), text: z.string() })),
  hasNewer: z.boolean(),
});

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

const created = async (path: string, body: unknown, method = "POST"): Promise<void> => {
  const response = await call(method, path, body);
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
};

const find = async (response: Promise<Response>): Promise<z.output<typeof Results>["groups"]> =>
  Results.parse(await (await response).json()).groups;

const jobOf = (userId: string, title: string) => ({
  userId,
  title,
  instruction: "Collect news about the zeppelin",
  rrule: "FREQ=DAILY",
  time: "09:00",
  timeZone: "Europe/Moscow",
});

/** A chat with one message that holds the word and a long tail of newer ones */
async function talk(userId: string, title: string): Promise<{ chat: string; first: string }> {
  const chat = await db.conversation.create({ data: { userId, kind: "chat", title } });
  const say = (text: string, channel = "web") =>
    db.message.create({
      data: { userId, conversationId: chat.id, role: "user", channel, text },
    });
  const first = await say(`Where is the zeppelin of ${title}?`);
  await say("zeppelin card answer", "decision");
  for (let index = 0; index < 12; index += 1) await say(`filler ${index}`);
  return { chat: chat.id, first: first.id };
}

beforeAll(async () => {
  api = await startApi();
  db = createPrismaClient(api.databaseUrl);
  cookie = await signIn(api);

  const owner = await db.user.findUniqueOrThrow({ where: { telegramId: OWNER_TELEGRAM_ID } });
  const own = await talk(owner.id, "Acme");
  chatId = own.chat;
  oldMessageId = own.first;
  await db.job.create({ data: jobOf(owner.id, "Morning digest") });

  await created("/memory/file", { path: "travel.md", content: "The zeppelin pass" }, "PUT");
  await created("/artifacts", { title: "Flight plan", kind: "document", content: "# Zeppelin" });
  await created("/calendar/events", {
    title: "Zeppelin boarding",
    start: "2026-12-20T10:00",
    end: "2026-12-20T11:00",
  });

  const stranger = await db.user.create({ data: { telegramId: 777n } });
  await talk(stranger.id, "Foreign");
  await db.job.create({ data: jobOf(stranger.id, "Foreign zeppelin") });
  const calendar = await db.calendar.create({ data: { userId: stranger.id, name: "Foreign" } });
  await db.calendarEvent.create({
    data: {
      userId: stranger.id,
      calendarId: calendar.id,
      title: "Foreign zeppelin",
      startLocal: "2026-12-20T10:00",
      endLocal: "2026-12-20T11:00",
      timeZone: "UTC",
      startsAt: new Date("2026-12-20T10:00:00Z"),
      endsAt: new Date("2026-12-20T11:00:00Z"),
    },
  });
  await db.artifact.create({
    data: {
      userId: stranger.id,
      kind: "document",
      title: "Foreign",
      mime: "text/markdown",
      source: "owner",
      searchText: "Foreign\nzeppelin",
    },
  });
  await db.artifact.create({
    data: {
      userId: stranger.id,
      kind: "document",
      title: "foreign.md",
      memoryPath: "foreign.md",
      mime: "text/markdown",
      source: "owner",
      searchText: "foreign.md\nzeppelin",
    },
  });
}, 180_000);

afterAll(async () => {
  await db?.$disconnect();
  await api?.stop();
}, 60_000);

describe("search across the core", () => {
  test("finds the owner's things with the screen of each and nothing of another user", async () => {
    const groups = await find(call("GET", "/search?q=zeppelin"));
    const paths = new Map(groups.map((group) => [group.source, group.hits.map((hit) => hit.path)]));
    expect([...paths.keys()].toSorted()).toEqual([
      "artifacts",
      "calendar",
      "chats",
      "jobs",
      "memory",
    ]);
    expect(paths.get("chats")).toEqual([`/c/${chatId}?message=${oldMessageId}`]);
    expect(paths.get("artifacts")?.[0]).toStartWith("/artifacts?open=");
    expect(paths.get("calendar")?.[0]).toStartWith("/calendar?view=day&date=2026-12-20&event=");
    expect(paths.get("memory")).toEqual(["/memory?file=travel.md"]);
    expect(paths.get("jobs")?.[0]).toStartWith("/settings/jobs/");
    expect(JSON.stringify(groups)).not.toContain("Foreign");
    expect(JSON.stringify(groups)).not.toContain("foreign");
  });

  test("a token sees only the sections it may read", async () => {
    const setup = z
      .object({ secret: z.string() })
      .parse(await (await call("POST", "/security/totp/setup")).json());
    await created("/security/totp/enable", { code: totpCode(setup.secret, totpStep(new Date())) });
    const sources = async (permissions: TokenPermissions): Promise<string[]> => {
      const answer = await call("POST", "/tokens", { name: "Script", permissions, modules: [] });
      const { secret } = z.object({ secret: z.string() }).parse(await answer.json());
      const groups = await find(
        fetch(`${api.base}/api/search?q=zeppelin`, {
          headers: { authorization: `Bearer ${secret}` },
        }),
      );
      return groups.map((group) => group.source);
    };
    expect(await sources({ modules: "read" })).toEqual([]);
    expect(await sources({ modules: "read", memory: "read" })).toEqual(["memory"]);
  });

  test("a chat opens around an old message and ignores a message it does not hold", async () => {
    const read = async (query: string) =>
      History.parse(await (await call("GET", `/conversations/${chatId}/messages?${query}`)).json());
    const around = await read(`limit=4&around=${oldMessageId}`);
    expect(around.messages.map((message) => message.id)).toContain(oldMessageId);
    expect(around.messages).toHaveLength(4);
    expect(around.hasNewer).toBe(true);
    const foreign = await db.message.findFirstOrThrow({
      where: { conversationId: { not: chatId } },
    });
    const ignored = await read(`limit=4&around=${foreign.id}`);
    expect(ignored.messages.at(-1)?.text).toBe("filler 11");
    expect(ignored.hasNewer).toBe(false);
  });
});
