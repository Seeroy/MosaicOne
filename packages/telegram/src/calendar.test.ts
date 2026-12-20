import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { createBot, type MosaicBot } from "./bot.ts";
import { agendaMessage } from "./calendar.ts";
import { MESSAGE_LIMIT } from "./markdown.ts";
import type { Agenda, AgendaRequest } from "./ports/calendar.ts";
import { FAKE_BOT_INFO, type FakeBotApi, startFakeBotApi } from "./testing/fake-bot-api.ts";
import { NO_SIGN_IN } from "./testing/no-sign-in.ts";

const OWNER = 424242;

const week: Agenda = {
  period: "week",
  from: "2026-11-30",
  to: "2026-12-06",
  previous: "2026-11-23",
  next: "2026-12-07",
  days: [
    {
      date: "2026-12-03",
      entries: [
        { start: null, end: null, title: "Offsite", location: "", done: false },
        {
          start: "10:00",
          end: "10:30",
          title: "Standup <Acme> [x](https://evil.test)",
          location: "Room 2",
          done: false,
        },
      ],
    },
  ],
  failed: [],
};

let api: FakeBotApi;
let mosaic: MosaicBot;
let requests: Array<{ telegramId: bigint; request: AgendaRequest }> = [];

beforeAll(() => {
  api = startFakeBotApi();
  mosaic = createBot({
    token: "123456:test",
    apiRoot: api.url,
    botInfo: FAKE_BOT_INFO,
    webUrl: "https://hub.acme.test",
    miniApp: () => "https://hub.acme.test/tma",
    directory: { isKnownUser: async (id) => id === BigInt(OWNER) },
    login: NO_SIGN_IN,
    calendar: {
      agenda: async (telegramId, request) => {
        requests.push({ telegramId, request });
        return request.kind === "phrase" && request.text === "whenever" ? "unknownPhrase" : week;
      },
    },
  });
});

afterAll(async () => {
  await api.stop();
});

beforeEach(() => {
  api.calls.length = 0;
  requests = [];
});

const message = (text: string, type: "private" | "group" = "private") => ({
  update_id: 1,
  message: {
    message_id: 1,
    date: 0,
    chat:
      type === "private"
        ? { id: OWNER, type, first_name: "Alex" }
        : { id: -100, type, title: "Acme" },
    from: { id: OWNER, is_bot: false, first_name: "Alex" },
    text,
    entities: [{ type: "bot_command" as const, offset: 0, length: "/cal".length }],
  },
});

const press = (data: string) => ({
  update_id: 2,
  callback_query: {
    id: "cb",
    chat_instance: "ci",
    from: { id: OWNER, is_bot: false, first_name: "Alex" },
    data,
    message: {
      message_id: 7,
      date: 0,
      chat: { id: OWNER, type: "private" as const, first_name: "Alex" },
    },
  },
});

describe("/cal", () => {
  test("shows today without words and passes the phrase otherwise", async () => {
    await mosaic.bot.handleUpdate(message("/cal"));
    await mosaic.bot.handleUpdate(message("/cal следующая неделя"));
    expect(requests.map((item) => item.request)).toEqual([
      { kind: "period", period: "day", date: null },
      { kind: "phrase", text: "следующая неделя" },
    ]);
    const sent = api.calls.find((call) => call.method === "sendMessage");
    const text = String(sent?.payload["text"]);
    expect(text).toContain("10:00-10:30 Standup &lt;Acme&gt;");
    expect(text).toContain("весь день Offsite");
    expect(text).not.toContain("<a href");
    const keyboard = JSON.stringify(sent?.payload["reply_markup"]);
    expect(keyboard).toContain("cal:w:2026-12-07");
    expect(keyboard).toContain("cal:w:-");
    expect(keyboard).toContain("https://hub.acme.test/tma/calendar?view=week&date=2026-11-30");
  });

  test("says when the words name no period", async () => {
    await mosaic.bot.handleUpdate(message("/cal whenever"));
    expect(String(api.calls.at(-1)?.payload["text"])).toContain("/cal завтра");
  });

  test("keeps silent in a group", async () => {
    await mosaic.bot.handleUpdate(message("/cal", "group"));
    expect(requests).toEqual([]);
  });

  test("a button redraws the same message for its period", async () => {
    await mosaic.bot.handleUpdate(press("cal:m:2027-01-01"));
    expect(requests).toEqual([
      {
        telegramId: BigInt(OWNER),
        request: { kind: "period", period: "month", date: "2027-01-01" },
      },
    ]);
    expect(api.calls.some((call) => call.method === "editMessageText")).toBe(true);
  });
});

describe("agenda message", () => {
  test("a crowded month is cut to one message and says how much is left", () => {
    const entry = {
      start: "10:00",
      end: "11:00",
      title: "x".repeat(200),
      location: "",
      done: false,
    };
    const text = agendaMessage(
      {
        ...week,
        period: "month",
        days: [{ date: "2026-12-03", entries: Array.from({ length: 80 }, () => entry) }],
      },
      "en",
    );
    expect(text.length).toBeLessThan(MESSAGE_LIMIT);
    expect(text).toMatch(/and \d+ more/);
  });

  test("a year is counted by months, an empty day says so", () => {
    expect(agendaMessage({ ...week, period: "year", from: "2026-01-01" }, "ru")).toContain(
      "Декабрь · Записей: 2",
    );
    expect(agendaMessage({ ...week, period: "day", days: [] }, "ru")).toContain(
      "Ничего не запланировано",
    );
  });
});
