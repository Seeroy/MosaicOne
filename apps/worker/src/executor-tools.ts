import type { ExecutorDeps } from "@mosaic/agent/executor";
import {
  compositeToolHost,
  coreSearchProviders,
  coreToolHost,
  createHomeTools,
  createHubSearch,
  createSearchTools,
  createThemeTools,
  type LinkableSource,
  linkToolHost,
  type ModuleSearch,
  type ModuleToolSource,
  moduleToolHost,
  projectToolHost,
  widgetToolHost,
} from "@mosaic/agent";
import type { ArtifactService, FontLibrary } from "@mosaic/artifacts";
import {
  CALENDAR_HELP,
  calendarSearch,
  createCalendarTools,
  withCalendarViews,
} from "@mosaic/calendar";
import type { Database } from "@mosaic/core";
import { EXTENSIONS_HELP, type Extensions } from "@mosaic/extensions";
import { createBackgroundTools, createJobTools } from "@mosaic/jobs";
import {
  createDraftTools,
  createInstallRequest,
  type DraftModules,
  withdrawInstallRequest,
} from "@mosaic/module-runtime";
import { createStudioTools, ModuleDrafts, STUDIO_HELP } from "@mosaic/studio";

const HUB_ROOT = new URL("../../../", import.meta.url).pathname;

/** What the tools of a run need from the modules; ModuleManager satisfies it as is */
export type ToolModules = ModuleToolSource &
  DraftModules &
  ModuleSearch &
  LinkableSource &
  Parameters<typeof createHomeTools>[2] &
  Parameters<typeof withCalendarViews>[1];

export interface ExecutorToolParts {
  prisma: Database;
  modules: ToolModules;
  artifacts: ArtifactService;
  fonts: FontLibrary;
  extensions: Pick<Extensions, "forRun">;
  dataDir: string;
  /** tells api that an install request changed, so the question in Telegram follows */
  announceInstall: (requestId: string) => Promise<void>;
}

type ExecutorTools = Required<
  Pick<
    ExecutorDeps,
    "tools" | "taskTools" | "attendedTools" | "administratorTools" | "extensions" | "help" | "views"
  >
>;

/** which tools each kind of run gets; apart from the executor so that they can be measured without a hub */
export function executorTools(parts: ExecutorToolParts): ExecutorTools {
  const { prisma, modules, artifacts, extensions } = parts;
  // every run may read the calendar, writing needs the owner in front of the card
  const calendar = createCalendarTools(prisma);
  const search = createHubSearch(modules, [
    ...coreSearchProviders(prisma, artifacts),
    calendarSearch(prisma),
  ]);
  const studio = createStudioTools({
    drafts: new ModuleDrafts({ dataDir: parts.dataDir, hubRoot: HUB_ROOT }),
    installed: async (slug) =>
      (await prisma.modulePackage.findUnique({
        where: { slug },
        select: { version: true, status: true, lastError: true },
      })) ?? undefined,
    installRequests: {
      ask: async ({ userId, name, archive }) => {
        const request = await createInstallRequest(prisma, {
          userId,
          source: "agent",
          draftName: name,
          archive,
        });
        await parts.announceInstall(request.id);
        return request;
      },
      withdraw: async (userId, requestId) => {
        const withdrawn = await withdrawInstallRequest(prisma, userId, requestId);
        if (withdrawn) await parts.announceInstall(requestId);
        return withdrawn;
      },
    },
  });
  const views = withCalendarViews(prisma, modules);
  return {
    // the module tools are looked up at call time, so an install while the worker runs is picked up
    tools: compositeToolHost([
      coreToolHost([
        ...createSearchTools(search),
        ...calendar.filter((tool) => tool.kind === "read"),
      ]),
      linkToolHost(prisma, modules, "reading"),
      projectToolHost(prisma, modules, "reading"),
      moduleToolHost(modules),
    ]),
    // a background task proposes events too; it never gets the attended tools below
    taskTools: compositeToolHost([
      coreToolHost(
        calendar.filter((tool) => tool.kind !== "read"),
        [CALENDAR_HELP],
      ),
      linkToolHost(prisma, modules, "writing"),
      projectToolHost(prisma, modules, "writing"),
    ]),
    attendedTools: compositeToolHost([
      coreToolHost(createJobTools(prisma)),
      coreToolHost(createBackgroundTools(prisma)),
      coreToolHost(createDraftTools(prisma, modules)),
      coreToolHost(createThemeTools(prisma, parts.fonts)),
      coreToolHost(
        createHomeTools(
          prisma,
          views,
          modules,
          widgetToolHost(
            [...createSearchTools(search), ...calendar, ...createJobTools(prisma)],
            modules,
          ),
        ),
      ),
      coreToolHost(
        calendar.filter((tool) => tool.kind !== "read"),
        [CALENDAR_HELP],
      ),
      linkToolHost(prisma, modules, "writing"),
      projectToolHost(prisma, modules, "writing"),
    ]),
    // a module written here ends up running on this machine
    administratorTools: coreToolHost(studio, [STUDIO_HELP]),
    extensions: () => extensions.forRun(),
    help: [CALENDAR_HELP, STUDIO_HELP, EXTENSIONS_HELP],
    views,
  };
}
