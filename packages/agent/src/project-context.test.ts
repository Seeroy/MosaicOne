import { describe, expect, test } from "bun:test";
import { UsageMeter } from "@mosaic/ai";
import { createArtifactTools } from "./artifact-tools.ts";
import { coreToolHost } from "./core-tools.ts";
import {
  excerptBudgetChars,
  excerptsOf,
  excerptsText,
  type ProjectForPrompt,
  type ProjectSource,
  projectPromptBlock,
  projectTag,
  queryStems,
} from "./project-context.ts";
import { projectMemoryPath } from "./project-memory.ts";
import { runAgent } from "./runner.ts";
import {
  MemoryArtifacts,
  MemoryConversation,
  MemoryEvents,
  MemoryFiles,
  MemoryRuns,
  MemoryToolCalls,
  memoryUsageSink,
  scriptedGateway,
} from "./testing/memory.ts";

const memoryPath = "projects/acme.md";
const forPrompt: ProjectForPrompt = {
  title: "Acme office",
  instruction: "Answer with numbers",
  memory: { path: memoryPath, content: "Budget agreed with Alex" },
  files: { listed: [{ id: "a1", title: "estimate.md", kind: "document" }], total: 3 },
};

const source: ProjectSource = {
  forPrompt: async ({ knowledge }) =>
    knowledge ? forPrompt : { title: forPrompt.title, instruction: forPrompt.instruction },
  documents: async () => [
    { id: "a1", title: "estimate.md", text: "Flooring costs 42000.\n\nPaint is in stock." },
  ],
};

async function ask(mode: "hub" | "clean") {
  const files = new MemoryFiles();
  await files.write(memoryPath, "Budget agreed with Alex", { source: "t", alwaysInContext: true });
  const gateway = scriptedGateway({ content: "42000" });
  await runAgent(
    {
      gateway,
      tools: coreToolHost(createArtifactTools({ store: new MemoryArtifacts(), inProject: true })),
      toolCalls: new MemoryToolCalls(),
      conversations: new MemoryConversation([]),
      runs: new MemoryRuns(),
      sink: new MemoryEvents(),
      meter: new UsageMeter(memoryUsageSink(), { rubPerUsd: () => null }),
      memory: files,
      project: source,
    },
    {
      runId: "r1",
      conversationId: "c1",
      triggerMessageId: "m1",
      userText: "How much is the flooring?",
      context: { userId: "u1", locale: "en", timeZone: "UTC" },
      mode,
      signal: new AbortController().signal,
    },
  );
  const messages = gateway.requests[0]?.messages ?? [];
  return {
    system: String(messages[0]?.content),
    last: String(messages.at(-1)?.content),
  };
}

describe("a run in a project", () => {
  test("gets the instruction and memory in the prompt and found passages before the message", async () => {
    const sent = await ask("hub");
    expect(sent.system).toContain('project "Acme office"');
    expect(sent.system).toContain("Answer with numbers");
    expect(sent.system).toContain("and 2 more");
    expect(sent.system).not.toContain("42000");
    // the file of the project is not repeated by the general memory
    expect(sent.system.split("Budget agreed with Alex")).toHaveLength(2);
    expect(sent.last).toContain("Flooring costs 42000");
    expect(sent.last.endsWith("How much is the flooring?")).toBe(true);
  });

  test("a clean chat gets the instruction and nothing stored", async () => {
    const sent = await ask("clean");
    expect(sent.system).toContain("Answer with numbers");
    expect(sent.system).not.toContain("Budget agreed");
    expect(sent.system).not.toContain("estimate.md");
    expect(sent.last).toBe("How much is the flooring?");
  });
});

describe("records of modules in a project", () => {
  test("are listed with their tag and say where a passage came from", () => {
    const block = projectPromptBlock(
      {
        ...forPrompt,
        records: { tag: "acme", listed: [{ module: "notes", id: "n1", title: "Plan" }], total: 2 },
      },
      new Set(),
    );
    expect(block).toContain('filed under the tag "acme"');
    expect(block).toContain("- Plan [notes] n1");
    expect(block).toContain("and 1 more");
    const found = excerptsOf(
      [{ id: "n1", title: "Plan", text: "flooring first", module: "notes" }],
      ["floor"],
      1000,
    );
    expect(excerptsText(found)).toContain("### Plan (notes record n1)");
  });

  test("a project tag is written the way modules keep tags", () => {
    expect(projectTag("  #Ремонт Офиса Acme ")).toBe("ремонт офиса acme");
    expect(projectTag("x".repeat(40))).toHaveLength(30);
  });
});

describe("passages", () => {
  test("another form of a word is found and common short words are skipped", () => {
    expect(queryStems("и сколько в сметы")).toEqual(["сколь", "смет"]);
  });

  test("the best passages come first and stay inside the budget", () => {
    const filler = "x".repeat(600);
    const documents = [
      { id: "1", title: "one", text: `floor ${filler}\n\nfloor price ${filler}` },
      { id: "2", title: "two", text: "nothing here" },
    ];
    const found = excerptsOf(documents, ["floor", "price"], 700);
    expect(found).toHaveLength(1);
    expect(found[0]?.text.startsWith("floor price")).toBe(true);
  });

  test("a small window gives a smaller budget", () => {
    expect(excerptBudgetChars(200_000)).toBe(12_000);
    expect(excerptBudgetChars(8000)).toBe(4800);
  });

  test("no project adds nothing to the prompt", () => {
    expect(projectPromptBlock(null, new Set())).toBe("");
  });
});

const searchSchema = (inProject: boolean): string =>
  JSON.stringify(
    coreToolHost(createArtifactTools({ store: new MemoryArtifacts(), inProject })).find(
      "artifact_search",
    )?.inputSchema,
  );

describe("artifact_search in a project", () => {
  test("offers the whole library only inside a project", () => {
    expect(searchSchema(true)).toContain("wholeLibrary");
    expect(searchSchema(false)).not.toContain("wholeLibrary");
  });
});

describe("the memory path of a project", () => {
  test("is the title in Latin letters, numbered when taken", () => {
    expect(projectMemoryPath("Ремонт офиса Acme", new Set())).toBe("projects/remont-ofisa-acme.md");
    expect(projectMemoryPath("Acme", new Set(["projects/acme.md", "projects/acme-2.md"]))).toBe(
      "projects/acme-3.md",
    );
    expect(projectMemoryPath("***", new Set())).toBe("projects/project.md");
  });
});
