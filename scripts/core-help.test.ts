import { describe, expect, test } from "bun:test";
import { CORE_HELP, createArtifactTools, createHelpTool, createMemoryTools } from "@mosaic/agent";
import { parseSuite, runCase, specOfStub } from "@mosaic/agent/evals";
import { MemoryArtifacts, MemoryFiles, scriptedGateway } from "@mosaic/agent/testing";
import { EVAL_PATTERNS, evalSources } from "./eval-sources.ts";

const ROOT = new URL("../", import.meta.url).pathname;
const { help, modules, coreSpecs, jobRun } = evalSources();

const scan = async (pattern: string, cwd: string = ROOT): Promise<string[]> =>
  (await Array.fromAsync(new Bun.Glob(pattern).scan({ cwd }))).toSorted();

// every screen of the web app and the section that explains it; a new screen fails here until it has one
const SCREENS: Record<string, string> = {
  "": "home",
  artifacts: "artifacts",
  "c/[id]": "chat",
  calendar: "calendar",
  chat: "chat",
  chats: "chat",
  "m/[slug]": "modules",
  "m/[slug]/[...path]": "modules",
  memory: "memory",
  notifications: "notifications",
  projects: "projects",
  "projects/[id]": "projects",
  settings: "home",
  "settings/about": "modules",
  "settings/account": "account",
  "settings/ai": "ai",
  "settings/api-keys": "security",
  "settings/appearance": "appearance",
  "settings/audit": "logs",
  "settings/automations": "automations",
  "settings/calendar": "calendar",
  "settings/data": "data",
  "settings/encryption": "security",
  "settings/extensions": "extensions",
  "settings/jobs": "jobs",
  "settings/jobs/[id]": "jobs",
  "settings/logs": "logs",
  "settings/models": "ai",
  "settings/modules": "modules",
  "settings/notifications": "notifications",
  "settings/privacy": "data",
  "settings/providers": "ai",
  "settings/runs": "logs",
  "settings/security": "security",
  "settings/sharing": "sharing",
  "settings/skills": "extensions",
  "settings/sources": "web",
  "settings/telegram": "telegram",
  "settings/usage": "usage",
  "settings/users": "account",
};

describe("help of the core", () => {
  test("every screen of the web app has a section with a guide and questions", async () => {
    const pages = await scan("**/page.tsx", `${ROOT}apps/web/src/app/(app)`);
    const screens = pages
      .map((page) => page.replace(/\/?page\.tsx$/, ""))
      .filter((screen) => !screen.startsWith("dev/"));
    expect(screens.filter((screen) => SCREENS[screen] === undefined)).toEqual([]);
    const slugs = help.map((section) => section.slug);
    expect(Object.values(SCREENS).filter((slug) => !slugs.includes(slug))).toEqual([]);
    for (const section of help) {
      expect(section.text.startsWith("# ")).toBe(true);
      expect(section.faq.length).toBeGreaterThan(0);
    }
  });

  test("a guide names only tools that exist", () => {
    const real = new Set(
      [
        ...createMemoryTools({ store: new MemoryFiles(), runId: "test" }),
        ...createArtifactTools({ store: new MemoryArtifacts() }),
        ...coreSpecs,
      ].map((tool) => tool.name),
    );
    for (const name of ["web_search", "source_search", "feed_read", "web_fetch", "get_help"]) {
      real.add(name);
    }
    const named = [...CORE_HELP, ...help].flatMap((section) =>
      [
        ...section.text.matchAll(
          /`((?:memory|artifact|jobs|calendar|web|source|feed|links|projects)_[a-z_]+)`/g,
        ),
      ].map((match) => `${section.slug}: ${match[1] ?? ""}`),
    );
    expect(named.filter((entry) => !real.has(entry.split(": ")[1] ?? ""))).toEqual([]);
  });

  test("every eval suite parses and borrows only tools of the core that exist", async () => {
    const files = (await Promise.all(EVAL_PATTERNS.map((pattern) => scan(pattern)))).flat();
    expect(files).toContain("evals/core.yaml");
    expect(files).toContain("packages/calendar/evals/calendar.yaml");
    for (const file of files) {
      const suite = parseSuite(await Bun.file(`${ROOT}${file}`).text(), file);
      const tools = [...suite.tools, ...suite.cases.flatMap((item) => item.tools)];
      for (const tool of tools) {
        const spec = specOfStub(tool, coreSpecs);
        expect(spec.name).toBe(tool.name);
      }
      const guides = [...help, ...modules];
      expect(suite.skills.filter((slug) => !guides.some((item) => item.slug === slug))).toEqual([]);
      for (const item of suite.cases) {
        if (item.job) expect(jobRun(item.job, item.locale).text).toContain(item.job.instruction);
      }
      // the arguments a case expects must be arguments the tool takes
      for (const item of suite.cases) {
        for (const wanted of item.expect.tools) {
          if (typeof wanted === "string" || wanted.input === undefined) continue;
          const spec = coreSpecs.find((candidate) => candidate.name === wanted.name);
          if (!spec) continue;
          const schema: unknown = spec.inputSchema;
          const known =
            typeof schema === "object" && schema !== null && "properties" in schema
              ? Object.keys(Object(schema.properties))
              : [];
          expect(Object.keys(wanted.input).filter((key) => !known.includes(key))).toEqual([]);
        }
      }
    }
  });

  test("get_help answers with the guide and the questions in the owner's language", async () => {
    const tool = createHelpTool({ skills: () => [{ slug: "notes", text: "# Notes" }] }, help);
    const ask = (module: string, locale: string) =>
      tool.run(tool.input.parse({ module }), { userId: "u", locale, timeZone: "UTC" });
    expect(await ask("calendar", "ru")).toMatchObject({
      faq: expect.arrayContaining([expect.objectContaining({ question: "Как создать событие?" })]),
    });
    expect(await ask("memory", "en")).toMatchObject({
      faq: expect.arrayContaining([
        expect.objectContaining({ question: "What is memory and where is it?" }),
      ]),
    });
    expect(await ask("notes", "ru")).toEqual({ module: "notes", guide: "# Notes" });
    expect(await ask("nothing", "ru")).toMatchObject({
      error: expect.stringContaining("calendar"),
    });
  });

  test("a calendar case runs against the real tools of the core with made-up results", async () => {
    const file = "packages/calendar/evals/calendar.yaml";
    const suite = parseSuite(await Bun.file(`${ROOT}${file}`).text(), file);
    const wanted = suite.cases.find((item) => item.name === "deleting waits for the owner");
    if (!wanted) throw new Error("the case is gone");
    const eventId = "0b9f0f2e-0001-7000-8000-000000000002";
    const result = await runCase(suite, wanted, {
      help,
      coreSpecs,
      gateway: () =>
        scriptedGateway(
          {
            toolCalls: [{ name: "calendar_list", args: { from: "2026-12-03", to: "2026-12-03" } }],
          },
          { toolCalls: [{ name: "calendar_delete_event", args: { eventId } }] },
          { content: "Waiting for you." },
        ),
    });
    expect(result.failures).toEqual([]);
  });
});
