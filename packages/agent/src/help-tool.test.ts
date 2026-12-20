import { describe, expect, test } from "bun:test";
import { createHelpTool } from "./help-tool.ts";
import { buildSystemPrompt } from "./prompt.ts";

const faq = [{ q: { ru: "Как?", en: "How?" }, a: { ru: "Так", en: "So" } }];
const guides = [
  { slug: "shelf", text: "# Shelf", faq },
  { slug: "quiet", text: "", faq },
];
const help = createHelpTool({ skills: () => guides }, []);
const context = { userId: "u", timeZone: "Europe/Moscow" };

describe("get_help of a module", () => {
  test("gives the guide and the questions in the owner's language", async () => {
    expect(await help.run({ module: "shelf" }, { ...context, locale: "en" })).toEqual({
      module: "shelf",
      guide: "# Shelf",
      faq: [{ question: "How?", answer: "So" }],
    });
    expect(await help.run({ module: "quiet" }, { ...context, locale: "ru" })).toMatchObject({
      guide: "",
      faq: [{ question: "Как?", answer: "Так" }],
    });
  });

  test("a module with only questions adds no empty guide to the prompt", () => {
    const prompt = buildSystemPrompt({
      now: new Date("2030-01-01T00:00:00Z"),
      timeZone: "Europe/Moscow",
      locale: "en",
      mode: "hub",
      tools: [],
      skills: guides,
    });
    expect(prompt).toContain("## shelf");
    expect(prompt).not.toContain("## quiet");
  });
});
