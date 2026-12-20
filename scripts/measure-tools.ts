/**
 * What a request of each kind of run weighs, with every tool and with tools on demand (ADR-0069).
 * usage: bun scripts/measure-tools.ts [--builtin] [--skip slug,slug]
 * Takes modules/* and whatever external packages lie around; needs no database, model or network.
 * Tokens are estimates, four characters each.
 */
import {
  coreAskReaders,
  coreToolHost,
  createAskTools,
  createHubSearch,
  FindBook,
  loadHelp,
  moduleToolGroup,
  TOOL_LIMITS,
  type ToolHost,
  type ToolLimits,
  type ToolSpec,
} from "@mosaic/agent";
import { MemoryArtifacts, MemoryConversation, MemoryFiles } from "@mosaic/agent/testing";
import { ProviderRegistry } from "@mosaic/ai";
import { createScopedClient, SecretBox } from "@mosaic/core";
import { createExtensionTools, EXTENSIONS_HELP, Extensions } from "@mosaic/extensions";
import { jobEvalRun } from "@mosaic/jobs";
import { type Manifest, ManifestSchema, type ModuleGuide, refType } from "@mosaic/sdk";
import { executorTools, type ToolModules } from "../apps/worker/src/executor-tools.ts";
import { estimateTokens } from "../packages/agent/src/context.ts";
import { toolDefinitions } from "../packages/agent/src/loop/tools.ts";
import { runTools } from "../packages/agent/src/prisma/run-tools.ts";
import { prepareRun } from "../packages/agent/src/run-context.ts";
import type { RunInput, RunnerDeps } from "../packages/agent/src/runner.ts";
import { createCheckpointTool } from "../packages/jobs/src/background/tools.ts";
import { activateBackend } from "../packages/module-runtime/src/ctx-factory.ts";
import { grantsOf } from "../packages/module-runtime/src/grants.ts";
import type { ModuleDescription } from "../packages/module-runtime/src/instance.ts";

const ROOT = new URL("../", import.meta.url).pathname;
const EVERYTHING: ToolLimits = {
  max: Number.MAX_SAFE_INTEGER,
  sendAll: { tools: Number.MAX_SAFE_INTEGER, tokens: Number.MAX_SAFE_INTEGER },
  preselect: Number.MAX_SAFE_INTEGER,
};

/** a stand-in for a part of the hub that listing tools never touches */
// oxlint-disable-next-line typescript/consistent-type-assertions
const untouched = <T>(value: unknown = {}): T => value as T;

interface Loaded {
  manifest: Manifest;
  description: ModuleDescription;
  guide: ModuleGuide;
}

const argument = (name: string): string | undefined => {
  const at = Bun.argv.indexOf(name);
  return at < 0 ? undefined : Bun.argv[at + 1];
};

async function load(folder: string): Promise<Loaded> {
  const dir = `${ROOT}${folder}`;
  const manifest = ManifestSchema.parse(await Bun.file(`${dir}/mosaic-module.json`).json());
  // activation only registers, the database is never dialled
  const { runtime } = await activateBackend(
    `${dir}/${manifest.backend.entry.replace(/^backend\/index\.js$/, "src/backend/index.ts")}`,
    {
      id: manifest.id,
      slug: manifest.slug,
      version: manifest.version,
      process: "worker",
      databaseUrl: "postgresql://measure@localhost:1/measure",
      grants: grantsOf(manifest),
      aiProvider: manifest.permissions.aiProvider,
      providers: new ProviderRegistry(),
      localesDir: `${dir}/locales`,
    },
  );
  const description = runtime.describe();
  await runtime.close();
  const guided = await Bun.file(`${dir}/SKILL.md`).exists();
  const text = guided ? loadHelp(manifest.slug, new URL(`file://${dir}/`)).text : "";
  return { manifest, description, guide: { slug: manifest.slug, text } };
}

async function installation(): Promise<Loaded[]> {
  const skipped = new Set(argument("--skip")?.split(",") ?? []);
  const roots = Bun.argv.includes("--builtin") ? "modules" : "{modules,external}";
  const folders = [...new Bun.Glob(`${roots}/*/mosaic-module.json`).scanSync({ cwd: ROOT })]
    .map((file) => file.slice(0, file.lastIndexOf("/")))
    .filter((folder) => !skipped.has(folder.split("/")[1] ?? ""))
    .toSorted();
  const loaded: Loaded[] = [];
  for (const folder of folders) {
    try {
      loaded.push(await load(folder));
    } catch (error: unknown) {
      console.error(`skipped ${folder}: ${String(error)}`);
    }
  }
  return loaded;
}

const never = (): Promise<never> => Promise.reject(new Error("measuring runs no tools"));

function modulesOf(loaded: readonly Loaded[]): ToolModules {
  const tools = loaded.flatMap((item) => item.description.tools);
  return {
    listTools: () => tools,
    toolInfo: (name) => tools.find((tool) => tool.name === name),
    callTool: never,
    previewTool: never,
    summarizeTool: never,
    undoTool: never,
    skills: () => loaded.map((item) => item.guide).filter((guide) => guide.text !== ""),
    toolGroups: () => loaded.map((item) => moduleToolGroup(item.manifest)),
    search: () => Promise.resolve([]),
    contributions: () =>
      loaded.map(({ manifest, description }) => ({
        slug: manifest.slug,
        name: manifest.name,
        views: description.views,
        slots: [],
      })),
    loadCalendarLayer: never,
    calendarLayers: () => Promise.resolve([]),
    linkOf: () => null,
    linkKinds: () =>
      loaded.flatMap(({ manifest, description }) =>
        description.linkables.map((kind) => ({
          type: refType(manifest.id, kind.entity),
          slug: manifest.slug,
          moduleName: manifest.name,
          tile: manifest.tile,
          title: kind.title,
          icon: kind.icon,
        })),
      ),
    resolveRecords: never,
    searchRecords: never,
    renderView: never,
    contribution: () => undefined,
    checkEntity: never,
    commitEntity: never,
    evaluateEntity: never,
  };
}

/** answers every query of the tool setup with "there is one", so conditional tools are counted */
function fakePrisma(): ReturnType<typeof createScopedClient> {
  const table = {
    count: () => Promise.resolve(1),
    findFirst: () => Promise.resolve({ id: "x", parts: [] }),
    findMany: () => Promise.resolve([]),
    findUnique: () => Promise.resolve(null),
  };
  return untouched(new Proxy({}, { get: () => table }));
}

const loaded = await installation();
const modules = modulesOf(loaded);
const prisma = fakePrisma();
const secrets = new SecretBox(Buffer.alloc(32).toString("base64"));
const extensions = new Extensions({
  prisma,
  secrets,
  fetch: () => Promise.reject(new Error("offline")),
  checkAddress: () => Promise.resolve({ ok: true }),
  outward: {
    fetch: () => Promise.reject(new Error("offline")),
    checkAddress: () => Promise.resolve({ ok: true }),
  },
  dataDir: "/nonexistent",
  redisUrl: "redis://localhost:1",
});
const hosts = executorTools({
  prisma,
  modules,
  artifacts: untouched(),
  fonts: untouched(),
  extensions: {
    forRun: () =>
      Promise.resolve({
        tools: coreToolHost(createExtensionTools(extensions), [EXTENSIONS_HELP]),
        prompt: "",
      }),
  },
  dataDir: "/nonexistent",
  announceInstall: () => Promise.resolve(),
});

type Kind = "main" | "memory" | "job" | "task";

interface Weight {
  tools: readonly ToolSpec[];
  system: number;
}

const systemTokens = (messages: Awaited<ReturnType<typeof prepareRun>>["messages"]): number => {
  const content = messages[0]?.content;
  return typeof content === "string" ? estimateTokens(content) : 0;
};

async function toolsOfRun(kind: Kind, text: string): Promise<{ host: ToolHost; text: string }> {
  const job =
    kind === "job"
      ? jobEvalRun(
          {
            title: "Digest",
            instruction: text,
            sources: [],
            format: "auto",
            adjustments: "",
            seen: [],
          },
          "ru",
        )
      : null;
  const unattended = job
    ? { usageSource: "job:x", extraTools: job.tools }
    : kind === "task"
      ? {
          usageSource: "task:x",
          extraTools: [createCheckpointTool(prisma, "x")],
          task: {
            held: () => Promise.resolve(),
            confirmation: { level: () => Promise.resolve("ask" as const), broughtIn: false },
          },
        }
      : undefined;
  const conversationKind = kind === "job" ? "job" : kind === "memory" ? "chat" : "main";
  const { tools } = await runTools(
    {
      ...hosts,
      prisma,
      web: () => untouched(),
      artifacts: untouched(),
      redis: untouched(),
      secrets,
      runtime: untouched(),
    },
    {
      run: untouched({
        id: "x",
        userId: "x",
        conversationId: "x",
        conversation: { id: "x", kind: conversationKind },
      }),
      trigger: untouched({ id: "x", partId: null, parts: [], text }),
      project: null,
      unattended,
      models: [],
      meter: untouched(),
      media: untouched(),
      memory: untouched(new MemoryFiles()),
      attachments: untouched(),
      describe: undefined,
    },
  );
  return { host: tools, text: job?.text ?? text };
}

async function weigh(kind: Kind, words: string, limits: ToolLimits): Promise<Weight> {
  const { host, text } = await toolsOfRun(kind, words);
  const deps: RunnerDeps = untouched({
    gateway: { role: { tools: true, contextTokens: 128_000 } },
    tools: host,
    toolLimits: limits,
    conversations: new MemoryConversation([]),
    memory: new MemoryFiles(),
  });
  const input: RunInput = {
    runId: "x",
    conversationId: "x",
    triggerMessageId: "x",
    userText: text,
    context: { userId: "x", locale: "ru", timeZone: "Europe/Moscow" },
    mode: kind === "memory" ? "memory" : "hub",
    signal: new AbortController().signal,
  };
  const prepared = await prepareRun(deps, input, []);
  return { tools: prepared.tools.list(), system: systemTokens(prepared.messages) };
}

const definitionTokens = (specs: readonly ToolSpec[]): number =>
  specs.length === 0 ? 0 : estimateTokens(JSON.stringify(toolDefinitions(specs).defs));

const cell = ({ tools, system }: Weight): string => {
  const definitions = definitionTokens(tools);
  return `${tools.length} | ${definitions} | ${system || "-"} | ${definitions + system}`;
};

const CASES: ReadonlyArray<readonly [string, Kind, string]> = [
  ["main chat, small talk", "main", "Привет, как дела?"],
  ["main chat, a reminder", "main", "Напомни завтра в 10 позвонить в банк"],
  ["main chat, tasks and calendar", "main", "Разложи задачи по свободному времени в календаре"],
  ["memory chat", "memory", "Что ты обо мне знаешь?"],
  ["scheduled job", "job", "Пришли задачи на неделю"],
  ["background task", "task", "Разбери заметки и составь список задач"],
];

console.log(
  `Modules: ${loaded.map((item) => `${item.manifest.slug} (${item.description.tools.length})`).join(", ")}\n`,
);
console.log(
  "| Run | every tool: tools | definitions | system | together | on demand: tools | definitions | system | together |",
);
console.log("|---|---|---|---|---|---|---|---|---|");
for (const [name, kind, text] of CASES) {
  const all = await weigh(kind, text, EVERYTHING);
  const sent = await weigh(kind, text, TOOL_LIMITS);
  console.log(`| ${name} | ${cell(all)} | ${cell(sent)} |`);
}
const ask = createAskTools({
  hub: createHubSearch(modules, []),
  readers: coreAskReaders(new MemoryFiles(), new MemoryArtifacts()),
  modules,
  hidden: new Set(),
  book: new FindBook(),
  question: "Где заметка про отпуск?",
});
const asked = cell({ tools: ask.list(), system: 0 });
console.log(`| question to the search | ${asked} | ${asked} |`);
process.exit(0);
