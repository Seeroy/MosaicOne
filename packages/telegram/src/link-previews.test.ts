import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Api, InlineKeyboard } from "grammy";
import { noLinkPreviews } from "./link-previews.ts";
import { createTelegramSender } from "./sender.ts";
import { type FakeBotApi, startFakeBotApi } from "./testing/fake-bot-api.ts";
import { ChatTransport } from "./transport.ts";

const SHOWING = ["sendMessage", "editMessageText", "sendRichMessage"];
let fake: FakeBotApi;

beforeAll(() => {
  fake = startFakeBotApi();
});
afterAll(async () => {
  await fake.stop();
});

function allWithoutPreview(): void {
  const shown = fake.calls.filter((call) => SHOWING.includes(call.method));
  expect(shown.length).toBeGreaterThan(0);
  for (const call of shown)
    expect({ method: call.method, options: call.payload["link_preview_options"] }).toEqual({
      method: call.method,
      options: { is_disabled: true },
    });
}

describe("link previews", () => {
  test("every message the transport sends or edits, rich ones too, carries the option", async () => {
    fake.clear();
    const api = new Api("1:t", { apiRoot: fake.url });
    api.config.use(noLinkPreviews);
    const transport = new ChatTransport(api, 7);
    await transport.send("see https://evil.test/x");
    await transport.answer("see https://evil.test/x", new InlineKeyboard());
    await transport.replace(5, "see https://evil.test/x");
    await transport.card({ blocks: [], markdown: "https://evil.test" });
    await transport.redraw(5, { blocks: [], markdown: "https://evil.test" });
    await transport.edit(5, "https://evil.test");
    allWithoutPreview();
    expect(new Set(fake.calls.map((call) => call.method))).toContain("editMessageText");
  });

  test("a notification, new or edited, carries it", async () => {
    fake.clear();
    const sender = createTelegramSender({ token: "1:t", apiRoot: fake.url });
    await sender.send(7n, { title: "Link", body: "https://evil.test/x" });
    await sender.send(7n, { title: "Link", body: "https://evil.test/x", editMessageId: 9 });
    await sender.send(7n, { title: "List", body: "- https://evil.test/x\n- two" });
    allWithoutPreview();
  });

  test("an option set by the caller is kept", async () => {
    fake.clear();
    const api = new Api("1:t", { apiRoot: fake.url });
    api.config.use(noLinkPreviews);
    await api.sendMessage(7, "x", { link_preview_options: { is_disabled: false } });
    expect(fake.calls[0]?.payload["link_preview_options"]).toEqual({ is_disabled: false });
  });

  test("every Api and Bot made in the package that can send gets the guard", () => {
    // probe and files only read, so they have no text to preview
    const readOnly = new Set(["probe.ts", "files.ts"]);
    const sources = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory()
          ? sources(join(dir, entry.name))
          : entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")
            ? [join(dir, entry.name)]
            : [],
      );
    for (const file of sources(import.meta.dir)) {
      const code = readFileSync(file, "utf8");
      if (!/new (Api|Bot)\(/.test(code) || readOnly.has(file.split("/").at(-1) ?? "")) continue;
      expect({ file, guarded: code.includes("noLinkPreviews") }).toEqual({ file, guarded: true });
    }
  });
});
