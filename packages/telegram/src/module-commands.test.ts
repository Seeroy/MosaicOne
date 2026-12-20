import { describe, expect, test } from "bun:test";
import { helpMessages } from "./module-commands.ts";

const words = (text: string) => ({ ru: text, en: text });
const group = (name: string, ...commands: string[]) => ({
  name: words(name),
  commands: commands.map((command) => ({ command, description: words(`about ${command}`) })),
});

describe("the hint of /help", () => {
  test("lists the commands of modules after its own, without repeating the core ones", () => {
    expect(
      helpMessages("hint", [group("Notes", "note"), group("Sleep", "sleep_log")], "en"),
    ).toEqual(["hint\n\nSleep\n/sleep_log - about sleep_log"]);
  });

  test("goes on in another message when one is full", () => {
    const names = Array.from({ length: 200 }, (_, index) => `command_${index}`);
    const messages = helpMessages("hint", [group("A", ...names), group("B", ...names)], "en");
    expect(messages.length).toBeGreaterThan(1);
  });
});
