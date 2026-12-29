/** guides and tools taken from the real code, so the YAML does not repeat them */
import { readFileSync } from "node:fs";
import {
  CORE_HELP,
  createEarlierTalkTool,
  createHomeTools,
  createThemeTools,
  coreToolHost,
  type HelpEntry,
  type LinkableSource,
  linkToolHost,
  projectToolHost,
  loadHelp,
  moduleToolGroup,
  type ToolSpec,
  viewToolHost,
  widgetToolHost,
  createSearchTools,
} from "@mosaic/agent";
import { CALENDAR_HELP, createCalendarTools, withCalendarViews } from "@mosaic/calendar";
import { createScopedClient, SecretBox } from "@mosaic/core";
import { createDraftTools } from "@mosaic/module-runtime";
import { ManifestSchema } from "@mosaic/sdk";
import type { EvalOptions } from "@mosaic/agent/evals";
import { createBackgroundTools, createJobTools, jobEvalRun } from "@mosaic/jobs";
import { createStudioTools, ModuleDrafts, STUDIO_HELP } from "@mosaic/studio";
import {
  createExtensionTools,
  createSkillTools,
  EXTENSIONS_HELP,
  Extensions,
} from "@mosaic/extensions";

export const EVAL_PATTERNS = [
  "evals/*.yaml",
  "packages/*/evals/*.yaml",
  "modules/*/evals/*.yaml",
  "external/*/evals/*.yaml",
  "templates/module/evals/*.yaml",
];

/** the kinds the built-in modules offer, so that the link tools name them as in a hub */
const linkable: LinkableSource = {
  linkKinds: () =>
    ["notes/note", "tasks/task", "reminders/reminder"].map((name) => {
      const [slug = "", entity = ""] = name.split("/");
      const title = { ru: entity, en: entity };
      return {
        type: `mosaic.${slug}/${entity}`,
        slug,
        moduleName: { ru: slug, en: slug },
        tile: { color: "core", icon: "pulse" },
        title,
        icon: "link",
      };
    }),
  resolveRecords: () => Promise.resolve(null),
  searchRecords: () => Promise.resolve(null),
  linkOf: () => null,
};

/** How the built-in modules and the packages describe their tool groups */
function moduleGroups(): ToolGroup[] {
  const root = new URL("../", import.meta.url).pathname;
  return [...new Bun.Glob("{modules,external}/*/mosaic-module.json").scanSync({ cwd: root })]
    .toSorted()
    .map((file) =>
      moduleToolGroup(ManifestSchema.parse(JSON.parse(readFileSync(`${root}${file}`, "utf8")))),
    );
}

/** The guides of the built-in modules and the packages, so that a suite can put its own into the prompt */
function moduleHelp(): HelpEntry[] {
  const root = new URL("../", import.meta.url);
  return [
    ...new Bun.Glob("{modules,external,templates}/*/SKILL.md").scanSync({ cwd: root.pathname }),
  ]
    .toSorted()
    .map((file) => {
      const folder = file.slice(0, -"SKILL.md".length);
      const slug =
        folder === "templates/module/"
          ? "template"
          : (folder.split("/")[1] ?? "").replace(/^_/, "");
      return loadHelp(slug, new URL(folder, root));
    });
}

export function evalSources(): {
  help: readonly HelpEntry[];
  modules: readonly HelpEntry[];
  coreSpecs: readonly ToolSpec[];
  jobRun: NonNullable<EvalOptions["jobRun"]>;
  groups: NonNullable<EvalOptions["groups"]>;
} {
  // listing a tool never queries: the address is never dialled
  const prisma = createScopedClient("postgresql://evals@localhost:1/evals");
  // a hub without modules: the only views are those of the calendar
  const views = withCalendarViews(prisma, {
    contributions: () => [],
    loadCalendarLayer: async () => [],
    linkOf: () => null,
    renderView: async () => ({ widget: null, node: null }),
  });
  const noModules = {
    listTools: () => [],
    toolInfo: () => undefined,
    callTool: () => Promise.reject(new Error("evals run no modules")),
    previewTool: () => Promise.resolve(null),
    undoTool: () => Promise.reject(new Error("evals run no modules")),
  };
  // the same holds for extensions: nothing is downloaded or connected while the tools are listed
  const extensions = new Extensions({
    prisma,
    secrets: new SecretBox(Buffer.alloc(32).toString("base64")),
    fetch: () => Promise.reject(new Error("evals do not reach the network")),
    checkAddress: () => Promise.resolve({ ok: true }),
    outward: {
      fetch: () => Promise.reject(new Error("evals do not reach the network")),
      checkAddress: () => Promise.resolve({ ok: true }),
    },
    dataDir: "/nonexistent",
    redisUrl: "redis://localhost:1",
  });
  return {
    help: [...CORE_HELP, CALENDAR_HELP, STUDIO_HELP, EXTENSIONS_HELP],
    modules: moduleHelp(),
    coreSpecs: [
      ...coreToolHost([
        createEarlierTalkTool({ read: () => Promise.resolve({ messages: [], hasMore: false }) }),
        ...createCalendarTools(prisma),
        ...createJobTools(prisma),
        ...createBackgroundTools(prisma),
        ...createDraftTools(prisma, {
          contribution: () => undefined,
          checkEntity: noModules.callTool,
          commitEntity: noModules.callTool,
          evaluateEntity: noModules.callTool,
          renderView: noModules.callTool,
        }),
        ...createThemeTools(prisma),
        ...createStudioTools({
          drafts: new ModuleDrafts({ dataDir: "/nonexistent", hubRoot: "/nonexistent" }),
          installed: () => Promise.resolve(undefined),
        }),
        ...createHomeTools(
          prisma,
          views,
          { contributions: () => [] },
          widgetToolHost([], noModules),
        ),
        ...createExtensionTools(extensions),
        ...createSkillTools(extensions.skills),
        // the stubbed answers of a case stand in for the hub's own search
        ...createSearchTools({ search: () => Promise.resolve([]) }),
      ]).list(),
      ...linkToolHost(prisma, linkable, "all").list(),
      ...projectToolHost(prisma, linkable, "all").list(),
      // show_view as a hub without modules offers it: the views of the calendar
      ...viewToolHost(views).list(),
    ],
    jobRun: jobEvalRun,
    groups: moduleGroups(),
  };
}
