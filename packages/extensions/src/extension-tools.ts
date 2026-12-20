/** What the agent may do about extensions themselves: find, install a skill, connect a server */
import { type AgentPreview, type CoreTool, defineCoreTool, grouped } from "@mosaic/agent";
import { z } from "zod";
import type { SkillBundle } from "./bundle.ts";
import { CatalogIdSchema, repositoryOf } from "./catalogs.ts";
import { missingFields } from "./fields.ts";
import { SKILL_NAME } from "./frontmatter.ts";
import { filesDigest, planDigest, shortPin } from "./pin.ts";
import type { McpRegistry } from "./registry.ts";
import { commandLine, type ServerPlan, type ServerSource } from "./server-plan.ts";
import type { ServerView } from "./server-view.ts";
import type { McpServers } from "./servers.ts";
import type { SkillSources } from "./skill-sources.ts";
import type { AgentSkills, SkillInput } from "./skills.ts";

const SETTINGS = "/settings/extensions";
const SCRIPT = /\.(?:ts|js|mjs|cjs|sh|bash|py)$/i;
const FOUND = 10;

const InstallInput = z
  .object({
    skill: z
      .string()
      .max(64)
      .regex(SKILL_NAME)
      .optional()
      .describe("name of a skill found in a catalog"),
    catalog: CatalogIdSchema.default("anthropics").describe("only with skill: where it was found"),
    url: z
      .url({ protocol: /^https?$/ })
      .max(500)
      .optional()
      .describe("a GitHub folder with SKILL.md, or the address of a SKILL.md"),
  })
  .refine((input) => (input.skill === undefined) !== (input.url === undefined), {
    message: "Give either skill or url",
  });

// the model cannot give a command to run or a key: both are typed by the owner in the settings
const ConnectInput = z
  .object({
    registryName: z.string().max(200).optional().describe("name from extensions_search"),
    mode: z.enum(["remote", "local"]).optional(),
    url: z
      .url({ protocol: /^https?$/ })
      .max(500)
      .optional()
      .describe("the address of a remote server"),
    transport: z
      .enum(["http", "sse"])
      .optional()
      .describe("only with url: sse for a server that speaks the older SSE transport"),
    title: z.string().min(1).max(100).optional(),
  })
  .refine((input) => (input.registryName === undefined) !== (input.url === undefined), {
    message: "Give either registryName or url",
  });

const LABELS = {
  ru: {
    skill: "Скилл",
    from: "Откуда",
    about: "Что делает",
    files: "Файлы",
    scripts: "Скрипты",
    keys: "Понадобятся ключи",
    server: "MCP-сервер",
    address: "Адрес",
    sse: "Адрес (устаревший SSE)",
    command: "Команда на этой машине",
    version: "Версия",
    pin: "Отпечаток",
    replaces: "Заменит",
    installed: "установленный скилл с тем же именем",
    risk: "Внимание",
    riskText: "Сторонние скиллы и серверы подключаются на ваш риск",
    noSandbox: "Запускается на машине хаба без песочницы и может читать его файлы и ключи",
    catalog: "каталог",
    none: "нет",
  },
  en: {
    skill: "Skill",
    from: "From",
    about: "What it does",
    files: "Files",
    scripts: "Scripts",
    keys: "Keys it will need",
    server: "MCP server",
    address: "Address",
    sse: "Address (legacy SSE)",
    command: "Command on this machine",
    version: "Version",
    pin: "Fingerprint",
    replaces: "Replaces",
    installed: "the installed skill of the same name",
    risk: "Mind",
    riskText: "Third-party skills and servers are connected at your own risk",
    noSandbox: "Runs on the machine of the hub with no sandbox and can read its files and keys",
    catalog: "the catalog",
    none: "none",
  },
} as const;

const labelsOf = (locale: string): (typeof LABELS)["ru" | "en"] =>
  locale === "en" ? LABELS.en : LABELS.ru;

const riskRow = (labels: ReturnType<typeof labelsOf>, runsHere: boolean) => ({
  label: labels.risk,
  value: runsHere ? `${labels.riskText}. ${labels.noSandbox}` : labels.riskText,
});

const skillInput = ({ skill, catalog, url }: z.output<typeof InstallInput>): SkillInput =>
  skill === undefined ? { kind: "url", url: url ?? "" } : { kind: "catalog", catalog, name: skill };

function serverSource({
  registryName,
  mode,
  url,
  transport,
  title,
}: z.output<typeof ConnectInput>): ServerSource {
  return registryName === undefined
    ? {
        kind: "url",
        url: url ?? "",
        ...(transport && { transport }),
        ...(title !== undefined && { title }),
      }
    : { kind: "registry", name: registryName, ...(mode && { mode }) };
}

function skillCard(
  bundle: SkillBundle,
  from: string,
  replaces: boolean,
  locale: string,
): AgentPreview {
  const labels = labelsOf(locale);
  const scripts = [...bundle.files.keys()].filter((path) => SCRIPT.test(path));
  const keys = bundle.header.secrets.map((secret) => secret.name);
  const pin = filesDigest(bundle.files);
  return {
    kind: "properties",
    pin,
    rows: [
      { label: labels.skill, value: bundle.header.name },
      { label: labels.from, value: from },
      { label: labels.about, value: bundle.header.description },
      { label: labels.files, value: String(bundle.files.size) },
      { label: labels.pin, value: shortPin(pin) },
      { label: labels.scripts, value: scripts.slice(0, 20).join(", ") || labels.none },
      ...(keys.length > 0 ? [{ label: labels.keys, value: keys.join(", ") }] : []),
      ...(replaces ? [{ label: labels.replaces, value: labels.installed }] : []),
      riskRow(labels, scripts.length > 0),
    ],
  };
}

function serverCard(plan: ServerPlan, locale: string): AgentPreview {
  const labels = labelsOf(locale);
  const keys = missingFields(plan.fields, plan.values);
  return {
    kind: "properties",
    pin: planDigest(plan),
    rows: [
      { label: labels.server, value: plan.title },
      { label: labels.from, value: plan.registryName ?? new URL(plan.url ?? "").host },
      ...(plan.description ? [{ label: labels.about, value: plan.description }] : []),
      plan.url === null
        ? { label: labels.command, value: commandLine([plan.command ?? "", ...plan.args]) }
        : { label: plan.transport === "sse" ? labels.sse : labels.address, value: plan.url },
      ...(plan.version ? [{ label: labels.version, value: plan.version }] : []),
      ...(keys.length > 0 ? [{ label: labels.keys, value: keys.join(", ") }] : []),
      riskRow(labels, plan.url === null),
    ],
  };
}

function connected(view: ServerView): Record<string, unknown> {
  const missing = view.fields.filter((field) => field.required && !field.filled);
  if (view.checking) {
    return {
      server: view.title,
      status: "checking",
      next: "The hub checks the connection in the background, the first start of a package takes up to a couple of minutes. Do not wait and do not call mcp_connect again: extensions_search shows the outcome later, and the tools appear once the server is ready.",
    };
  }
  return {
    server: view.title,
    status: view.status,
    tools: view.tools.map((tool) => tool.exposed),
    ...(view.lastError !== null && { error: view.lastError }),
    ...(view.status === "needs_keys" && {
      next: `The owner fills in ${missing.map((field) => field.name).join(", ")} in Settings, Agent extensions (${SETTINGS}). Never ask for a key in the chat.`,
    }),
    ...(view.status === "needs_auth" && {
      next: `The owner signs in to the server in Settings, Agent extensions (${SETTINGS})`,
    }),
  };
}

async function part<Value>(work: () => Promise<Value>): Promise<Value | { error: string }> {
  try {
    return await work();
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

export function createExtensionTools(ports: {
  skills: AgentSkills;
  servers: McpServers;
  sources: SkillSources;
  registry: McpRegistry;
}): CoreTool[] {
  const { skills, servers, sources, registry } = ports;
  const search = defineCoreTool({
    name: "extensions_search",
    label: { ru: "Поиск расширений", en: "Search extensions" },
    description:
      "Find extensions of the agent: skills of the catalogs (anthropics/skills, huggingface/skills, vercel-labs/agent-skills), MCP servers of the official registry, and what is installed already. Use it when the owner asks for a skill or to connect a service. The registry matches the names of servers, so search for one word such as the name of the service, in English.",
    kind: "read",
    input: z.object({
      query: z.string().trim().max(100),
      kind: z.enum(["skill", "mcp", "all"]).default("all"),
    }),
    run: async ({ query, kind }) => {
      const [installedSkills, connectedServers] = await Promise.all([
        skills.list(),
        servers.list(),
      ]);
      return {
        installedSkills: installedSkills.map(({ name, enabled }) => ({ name, enabled })),
        connectedServers: connectedServers.map((server) => ({
          title: server.title,
          status: server.checking ? "checking" : server.status,
          enabled: server.enabled,
          registryName: server.registryName,
          tools: server.tools.map((tool) => tool.exposed),
          ...(server.lastError !== null && !server.checking && { error: server.lastError }),
        })),
        ...(kind !== "mcp" && {
          skills: await part(async () => {
            const found = await sources.catalog(query);
            return {
              found: found.skills
                .slice(0, FOUND)
                .map(({ name, catalog, description }) => ({ name, catalog, description })),
              ...(found.unavailable.length > 0 && { didNotAnswer: found.unavailable }),
            };
          }),
        }),
        ...(kind !== "skill" && {
          servers: await part(async () =>
            (await registry.search(query)).servers.slice(0, FOUND).map((server) => ({
              registryName: server.name,
              title: server.title,
              description: server.description,
              remote: server.remote !== null,
              local: server.local !== null,
              ...(server.remote === null && server.local === null && { cannotRun: server.other }),
              keys: (server.remote ?? server.local)?.fields.map((field) => field.name) ?? [],
            })),
          ),
        }),
      };
    },
  });

  const install = defineCoreTool({
    name: "extensions_install",
    label: { ru: "Установить скилл", en: "Install a skill" },
    about: ({ skill, url }) => skill ?? url ?? null,
    description:
      "Install an Agent Skill, from a catalog (skill and catalog as extensions_search gave them) or by address. The owner sees what it is and where from, and confirms. Keys of a skill are never passed here: the owner types them in the settings.",
    kind: "write",
    keepsCard: true,
    reportsBack: true,
    input: InstallInput,
    preview: async (input, { locale }) => {
      const source = skillInput(input);
      const bundle = await skills.load(source);
      const from =
        input.url ?? `${labelsOf(locale).catalog} ${repositoryOf(input.catalog)}: ${input.skill}`;
      return skillCard(bundle, from, (await skills.byName(bundle.header.name)) !== null, locale);
    },
    run: async (input, { pin }) => {
      const view = await skills.install(skillInput(input), pin);
      const missing = view.fields.filter((field) => !field.filled).map((field) => field.name);
      return {
        installed: view.name,
        files: view.files.length,
        ...(missing.length > 0 && {
          next: `The skill may need ${missing.join(", ")}: the owner fills them in Settings, Agent extensions (${SETTINGS})`,
        }),
      };
    },
  });

  const connect = defineCoreTool({
    name: "mcp_connect",
    label: { ru: "Подключить MCP-сервер", en: "Connect an MCP server" },
    about: ({ title, registryName, url }) => title ?? registryName ?? url ?? null,
    description:
      "Connect an MCP server: one of the official registry by its name, or a remote one by its address (Streamable HTTP, or the older SSE transport with transport: sse). The owner sees what is connected and confirms. Keys are never passed here: the owner types them in the settings. A local command can only be entered by the owner there.",
    kind: "write",
    keepsCard: true,
    reportsBack: true,
    input: ConnectInput,
    preview: async (input, { locale }) =>
      serverCard(await servers.plan(serverSource(input)), locale),
    run: async (input, { pin }) => connected(await servers.add(serverSource(input), {}, pin)),
  });

  return grouped("extensions", [search, install, connect]);
}
