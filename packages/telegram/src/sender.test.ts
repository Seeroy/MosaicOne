import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createTelegramSender, hasMarkdownBody } from "./sender.ts";
import { type FakeBotApi, startFakeBotApi, textOf } from "./testing/fake-bot-api.ts";

let fake: FakeBotApi;

beforeAll(() => {
  fake = startFakeBotApi();
});
afterAll(async () => {
  await fake.stop();
});

const body = "## Week\n**Done.** [dentist](/calendar?view=day) and <b>";

describe("notification body", () => {
  test("markdown of a job result is drawn, app links are only their words", async () => {
    fake.clear();
    const sender = createTelegramSender({ token: "1:t", apiRoot: fake.url });
    await sender.send(7n, { title: "Review", body, markdown: true });
    expect(fake.calls.map((call) => call.method)).toEqual(["sendRichMessage"]);
    expect(textOf(fake.calls[0]?.payload ?? {})).toContain("## Week\n**Done.** dentist and &lt;b>");
  });

  test("it falls back to HTML when the rich message is refused", async () => {
    fake.clear();
    fake.fail("sendRichMessage", { error_code: 400, description: "Bad Request" });
    const sender = createTelegramSender({ token: "1:t", apiRoot: fake.url });
    await sender.send(7n, { title: "Review", body, markdown: true });
    const text = fake.calls.at(-1)?.payload["text"];
    expect(text).toContain("<b>Week</b>\n<b>Done.</b> dentist and &lt;b&gt;");
  });

  test("any other body is shown as written", async () => {
    fake.clear();
    const sender = createTelegramSender({ token: "1:t", apiRoot: fake.url });
    await sender.send(7n, { title: "Reminder", body: "**as is**" });
    expect(fake.calls.at(-1)?.payload["text"]).toContain("**as is**");
  });
});

test("a result of a job or a task keeps its markdown after a snooze", () => {
  expect(hasMarkdownBody({ jobId: "j", jobRunId: "r" })).toBe(true);
  expect(hasMarkdownBody({ taskId: "t" })).toBe(true);
  expect(hasMarkdownBody({ type: "mosaic.notes/note", id: "n" })).toBe(false);
  expect(hasMarkdownBody(null)).toBe(false);
});
