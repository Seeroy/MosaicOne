import { describe, expect, test } from "bun:test";
import { UsageMeter } from "@mosaic/ai";
import { z } from "zod";
import type { Plan } from "./plan.ts";
import { portableObjectSchema } from "./portable-schema.ts";
import type { RunInput, RunnerDeps } from "./runner.ts";
import { runAgent } from "./runner.ts";
import {
  type FakeTool,
  fakeToolHost,
  MemoryConversation,
  MemoryEvents,
  MemoryPlans,
  MemoryRuns,
  memoryUsageSink,
  MemoryToolCalls,
  scriptedGateway,
  type ScriptedAnswer,
  type ScriptedGateway,
} from "./testing/memory.ts";
import { groupOfScreen, groupsInWords, moduleToolGroup, nameKeywords } from "./tool-groups.ts";
import { toolHintsOf } from "./tool-hints.ts";
import { type LoadedToolStore, openShelf, type ToolLimits, trimToWords } from "./tool-shelf.ts";
import type { ToolHost } from "./ports.ts";
import { viewToolHost } from "./views.ts";
import { compositeToolHost } from "./core-tools.ts";

const context = { userId: "u1", locale: "ru", timeZone: "Europe/Moscow" };

const tool = (name: string, extra: Partial<FakeTool> = {}): FakeTool => ({
  name,
  label: { ru: name, en: name },
  description: `Does ${name}`,
  kind: "read",
  reversible: false,
  inputSchema: { type: "object", properties: {} },
  ...extra,
});

const TOOLS: FakeTool[] = [
  tool("get_help"),
  tool("garden.list"),
  tool("garden.water", { kind: "write", preview: () => ({ kind: "summary", text: "Water" }) }),
  tool("pantry.list"),
  tool("themes_list", { group: "themes" }),
];

const GROUPS = [
  moduleToolGroup({
    slug: "garden",
    name: { ru: "Сад", en: "Garden" },
    description: { ru: "Растения", en: "Plants and watering" },
    keywords: ["растени", "полив"],
  }),
  moduleToolGroup({
    slug: "pantry",
    name: { ru: "Кладовая", en: "Pantry" },
    description: { ru: "Продукты", en: "Food at home" },
    keywords: ["продукт"],
  }),
];

/** everything is loaded on demand, however few the tools */
const ON_DEMAND: ToolLimits = { max: 128, sendAll: { tools: 0, tokens: 0 }, preselect: 80 };

class MemoryLoaded implements LoadedToolStore {
  readonly parts = new Map<string, string[]>();
  async read(conversationId: string, partId: string | null): Promise<string[]> {
    return this.parts.get(`${conversationId}/${partId}`) ?? [];
  }
  async save(conversationId: string, partId: string | null, groups: string[]): Promise<void> {
    this.parts.set(`${conversationId}/${partId}`, groups);
  }
}

function hostOf(tools: FakeTool[] = TOOLS): ToolHost & { ran: string[] } {
  const host = fakeToolHost(tools);
  return Object.assign(host, {
    groups: () => GROUPS,
    skills: () => [
      { slug: "garden", text: "Water in the morning." },
      { slug: "pantry", text: "Count the jars." },
    ],
  });
}

function kit(options: { tools?: FakeTool[]; limits?: ToolLimits } = {}) {
  const host = hostOf(options.tools);
  const loaded = new MemoryLoaded();
  const toolCalls = new MemoryToolCalls();
  const plans = new MemoryPlans();
  async function say(
    userText: string,
    answers: ScriptedAnswer[],
    input: Partial<RunInput> = {},
    deps: Partial<RunnerDeps> = {},
  ) {
    const gateway = scriptedGateway(...answers);
    const runs = new MemoryRuns();
    await runAgent(
      {
        gateway,
        tools: host,
        toolCalls,
        conversations: new MemoryConversation(),
        runs,
        sink: new MemoryEvents(),
        meter: new UsageMeter(memoryUsageSink(), { rubPerUsd: () => 100 }),
        plans,
        loadedTools: loaded,
        toolLimits: options.limits ?? ON_DEMAND,
        ...deps,
      },
      {
        runId: "r1",
        conversationId: "c1",
        triggerMessageId: "m1",
        userText,
        context,
        mode: "hub",
        signal: new AbortController().signal,
        ...input,
      },
    );
    return { gateway, runs };
  }
  return { host, loaded, toolCalls, plans, say };
}

const sentNames = (gateway: ScriptedGateway, request: number): string[] =>
  (gateway.requests[request]?.tools ?? []).flatMap((def) =>
    def.type === "function" ? [def.function.name] : [],
  );

const systemOf = (gateway: ScriptedGateway, request = 0): string =>
  String(gateway.requests[request]?.messages[0]?.content);

const resultsOf = (gateway: ScriptedGateway, request: number): string =>
  (gateway.requests[request]?.messages ?? [])
    .filter((message) => message.role === "tool")
    .map((message) => String(message.content))
    .join("\n");

const use = (...modules: string[]): ScriptedAnswer => ({
  toolCalls: [{ name: "use_module", args: { modules } }],
});

describe("tools on demand", () => {
  test("a small installation sends everything and spends no step on loading", async () => {
    const { say } = kit({
      limits: { max: 128, sendAll: { tools: 50, tokens: 12_000 }, preselect: 80 },
    });
    const { gateway } = await say("hello", [{ content: "Hi" }]);
    expect(sentNames(gateway, 0)).not.toContain("use_module");
    expect(sentNames(gateway, 0)).toContain("pantry__list");
    expect(systemOf(gateway)).toContain("Installed modules and their tools");
  });

  test("small talk gets the base and one line per group", async () => {
    const { say, loaded } = kit();
    const { gateway } = await say("hello", [{ content: "Hi" }]);
    expect(sentNames(gateway, 0)).toEqual(["get_help", "use_module"]);
    expect(systemOf(gateway)).toContain("- garden: Garden (Сад): Plants and watering");
    expect(systemOf(gateway)).toContain("- themes: ");
    expect(systemOf(gateway)).toContain("Loaded now: none.");
    expect(systemOf(gateway)).not.toContain("Water in the morning.");
    expect(loaded.parts.size).toBe(0);
  });

  test("use_module adds the tools and the guide, the list only grows at its end", async () => {
    const { say, loaded, host } = kit();
    const { gateway } = await say("hello", [
      use("pantry"),
      use("garden"),
      { toolCalls: [{ name: "garden__list", args: {} }] },
      { content: "Done" },
    ]);
    expect(sentNames(gateway, 1)).toEqual(["get_help", "use_module", "pantry__list"]);
    expect(sentNames(gateway, 2)).toEqual([
      "get_help",
      "use_module",
      "pantry__list",
      "garden__list",
      "garden__water",
    ]);
    expect(resultsOf(gateway, 2)).toContain("Water in the morning.");
    expect(host.ran).toEqual(["garden.list"]);
    expect(loaded.parts.get("c1/null")).toEqual(["pantry", "garden"]);
  });

  test("the next run of the part keeps them in the same order, a new part starts without", async () => {
    const { say } = kit();
    await say("hello", [use("pantry"), use("garden"), { content: "ok" }]);
    const next = await say("and now", [{ content: "ok" }]);
    expect(sentNames(next.gateway, 0)).toEqual([
      "get_help",
      "use_module",
      "pantry__list",
      "garden__list",
      "garden__water",
    ]);
    expect(systemOf(next.gateway)).toContain("Loaded now: pantry, garden.");
    expect(systemOf(next.gateway)).toContain("Count the jars.");
    const fresh = await say("and now", [{ content: "ok" }], { partId: "p2" });
    expect(sentNames(fresh.gateway, 0)).toEqual(["get_help", "use_module"]);
  });

  test("the words, the screen and the plan load groups before the model is asked", async () => {
    const words = await kit().say("Пора ли поливать растения?", [{ content: "ok" }]);
    expect(sentNames(words.gateway, 0)).toContain("garden__water");
    expect(sentNames(words.gateway, 0)).not.toContain("pantry__list");

    const screen = await kit().say("а это?", [{ content: "ok" }], {
      hints: toolHintsOf([{ type: "screen", path: "/m/pantry/jars" }]),
    });
    expect(sentNames(screen.gateway, 0)).toContain("pantry__list");

    const planned = kit();
    const plan: Plan = {
      steps: [{ text: "Проверить продукты", action: "read", status: "pending" }],
    };
    planned.plans.plan = plan;
    const resumed = await planned.say("продолжай", [{ content: "ok" }]);
    expect(sentNames(resumed.gateway, 0)).toContain("pantry__list");
  });

  test("a call of a tool that is not loaded runs nothing and loads it", async () => {
    const { say, host, toolCalls } = kit();
    const water = { toolCalls: [{ name: "garden__water", args: {} }] };
    const { gateway } = await say("hello", [water, water, { content: "waiting" }]);
    expect(resultsOf(gateway, 1)).toContain("not_executed");
    expect(sentNames(gateway, 1)).toContain("garden__water");
    expect(host.ran).toEqual([]);
    expect([...toolCalls.all.values()].map((call) => call.status)).toEqual(["pending"]);
  });

  test("loading works in a run that may only draft", async () => {
    const { say, host } = kit();
    await say(
      "hello",
      [use("garden"), { toolCalls: [{ name: "garden__list", args: {} }] }, { content: "ok" }],
      {},
      { draftOnly: true },
    );
    expect(host.ran).toEqual(["garden.list"]);
  });

  test("a name that does not exist comes back with the list", async () => {
    const { say } = kit();
    const { gateway } = await say("hello", [use("garage"), { content: "ok" }]);
    expect(resultsOf(gateway, 1)).toContain("No such group: garage");
  });
});

describe("the cap of a request", () => {
  const many = (slug: string, count: number): FakeTool[] =>
    Array.from({ length: count }, (_, index) => tool(`${slug}.t${index}`));
  const tools = [
    tool("get_help"),
    ...many("garden", 70),
    ...many("pantry", 70),
    ...many("huge", 200),
  ];

  test("is never passed: what does not fit is refused, a group too big for any request is cut", async () => {
    const { say } = kit({ tools });
    const { gateway } = await say("hello", [use("huge"), use("garden"), { content: "ok" }]);
    expect(sentNames(gateway, 1)).toHaveLength(128);
    expect(resultsOf(gateway, 1)).toContain('"leftOut":74');
    expect(resultsOf(gateway, 2)).toContain("No room for more tools");
    expect(sentNames(gateway, 2)).toHaveLength(128);
  });

  test("loading without the model leaves room for what it asks itself", async () => {
    const { say } = kit({ tools });
    const { gateway } = await say("растения и продукты", [{ content: "ok" }]);
    expect(sentNames(gateway, 0)).toHaveLength(72);
  });

  test("a run too short to load trims by the words", () => {
    const sent = trimToWords(hostOf(tools), ["сколько продуктов"], 75);
    expect(sent.map((spec) => spec.name).slice(0, 2)).toEqual(["get_help", "pantry.t0"]);
    expect(sent.length).toBeLessThanOrEqual(75);
  });
});

const names = (shelf: Awaited<ReturnType<typeof openShelf>>): Set<string> =>
  new Set(shelf.tools.list().map((spec) => spec.name.split(".")[0] ?? ""));
const result = async (shelf: Awaited<ReturnType<typeof openShelf>>, ...modules: string[]) =>
  z
    .record(z.string(), z.unknown())
    .parse(await shelf.tools.run("use_module", { modules }, context));

describe("a full shelf unloads what was used least recently", () => {
  const many = (slug: string, count: number): FakeTool[] =>
    Array.from({ length: count }, (_, index) => tool(`${slug}.t${index}`));
  const tools = [
    tool("get_help"),
    ...many("alpha", 60),
    ...many("beta", 60),
    ...many("gamma", 60),
    ...many("delta", 10),
  ];
  async function open(loaded: string[], pointed: string[] = [], texts: string[] = []) {
    const saved: string[][] = [];
    const shelf = await openShelf({
      host: hostOf(tools),
      loaded,
      texts,
      pointed,
      limits: ON_DEMAND,
      save: async (groups) => void saved.push(groups),
    });
    return { shelf, saved };
  }

  test("the least recently used goes, the report names it, the stored list follows", async () => {
    const { shelf, saved } = await open(["alpha", "beta"]);
    const answer = await result(shelf, "gamma");
    expect(answer["unloaded"]).toEqual(["alpha"]);
    expect(names(shelf).has("alpha")).toBe(false);
    expect(names(shelf).has("beta")).toBe(true);
    expect(names(shelf).has("gamma")).toBe(true);
    expect(saved.at(-1)).toEqual(["beta", "gamma"]);
  });

  test("a call of a tool moves its group to the newest end, so another goes", async () => {
    const { shelf, saved } = await open(["alpha", "beta"]);
    await shelf.tools.run("alpha.t0", {}, context);
    expect(saved.at(-1)).toEqual(["beta", "alpha"]);
    const answer = await result(shelf, "gamma");
    expect(answer["unloaded"]).toEqual(["beta"]);
    expect(saved.at(-1)).toEqual(["alpha", "gamma"]);
  });

  test("only as many as needed, and nothing when everything fits", async () => {
    const { shelf, saved } = await open(["alpha"]);
    const answer = await result(shelf, "beta");
    expect(answer["unloaded"]).toBeUndefined();
    expect(saved.at(-1)).toEqual(["alpha", "beta"]);
    const small = await result(shelf, "delta");
    expect(small["unloaded"]).toEqual(["alpha"]);
    expect(names(shelf).has("beta")).toBe(true);
  });

  test("groups of the same call and pointed groups are never unloaded", async () => {
    const { shelf } = await open(["alpha", "beta"], ["alpha"]);
    const answer = await result(shelf, "gamma");
    expect(answer["unloaded"]).toEqual(["beta"]);
    expect(names(shelf).has("alpha")).toBe(true);

    const both = await open(["alpha", "beta"]);
    const pair = await result(both.shelf, "beta", "gamma");
    expect(pair["unloaded"]).toEqual(["alpha"]);
    expect(names(both.shelf).has("beta")).toBe(true);
  });

  test("no thrash: what this run loaded stays and the rest is reported as no room", async () => {
    const { shelf } = await open(["alpha", "beta"]);
    await result(shelf, "gamma");
    const again = await result(shelf, "delta", "alpha");
    expect(again["unloaded"]).toEqual(["beta"]);
    expect(again["noRoom"]).toEqual(["alpha"]);
    await expect(result(shelf, "alpha")).rejects.toThrow(/No room for more tools/);
    await expect(result(shelf, "alpha")).rejects.toThrow(/nothing is needed from the owner/);
    await expect(result(shelf, "alpha")).rejects.not.toThrow(/new conversation/);
  });

  test("the words of a request unload by the same rule", async () => {
    const { shelf, saved } = await open(["alpha", "beta"], [], ["gamma please"]);
    expect(names(shelf).has("gamma")).toBe(true);
    expect(names(shelf).has("alpha")).toBe(false);
    // loading by words stops at 80 tools, so beta goes as well
    expect(names(shelf).has("beta")).toBe(false);
    expect(saved.at(-1)).toEqual(["gamma"]);
  });

  test("a call of a hidden tool loads its group by unloading the oldest", async () => {
    const { shelf } = await open(["alpha", "beta"]);
    expect(await shelf.tools.reveal?.("gamma__t0")).toBe(true);
    expect(names(shelf).has("alpha")).toBe(false);
  });
});

const named = (name: string) => ({
  id: name,
  title: { ru: name, en: name },
  summary: "",
  keywords: nameKeywords(name),
});

describe("what points at tools", () => {
  test("short keywords must match a whole word", () => {
    const group = { id: "jobs", title: { ru: "j", en: "j" }, summary: "", keywords: ["job"] };
    expect(groupsInWords(["a job"], [group])).toEqual(["jobs"]);
    expect(groupsInWords(["Jobs of Alex"], [group])).toEqual([]);
  });
  test("the words of a name match their other forms, and a short name still matches itself", () => {
    const groups = [named("Notes"), named("echo"), named("Напоминания")];
    expect(groupsInWords(["a note"], groups)).toEqual(["Notes"]);
    expect(groupsInWords(["echo this"], groups)).toEqual(["echo"]);
    expect(groupsInWords(["поставь напоминание"], groups)).toEqual(["Напоминания"]);
  });
  test("screens of the hub", () => {
    expect(groupOfScreen("/m/garden/1")).toBe("garden");
    expect(groupOfScreen("/settings/appearance")).toBe("themes");
    expect(groupOfScreen("/chat")).toBeUndefined();
  });
});

const view = (id: string) => ({ id, paramsSchema: { type: "object" } });

describe("show_view on demand", () => {
  test("speaks only of the views of loaded groups", async () => {
    const views = viewToolHost({
      contributions: () => [
        {
          slug: "garden",
          name: { ru: "Сад", en: "Garden" },
          views: [view("garden.beds")],
          slots: [],
        },
      ],
      renderView: async () => ({ widget: null, node: null }),
    });
    const host = compositeToolHost([hostOf(), views]);
    const shelf = await openShelf({ host, loaded: [], texts: [], pointed: [], limits: ON_DEMAND });
    const described = () =>
      shelf.tools.list().find((spec) => spec.name === "show_view")?.description;
    expect(described()).toBeUndefined();
    await shelf.tools.run("use_module", { modules: "garden" }, context);
    expect(described()).toContain("garden.beds");
    expect(shelf.tools.list().at(-1)?.name).toBe("show_view");
  });
});

describe("portable schemas", () => {
  test("leave out the expressions a format already says", () => {
    expect(portableObjectSchema({ type: "string", format: "uuid", pattern: "^x$" })).toEqual({
      type: "string",
      format: "uuid",
    });
    const time = { type: "string", pattern: "^\\d\\d:\\d\\d$" };
    expect(portableObjectSchema(time)).toEqual(time);
  });
});
