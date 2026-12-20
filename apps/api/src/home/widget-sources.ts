import {
  type AssembledWidget,
  coreSearchProviders,
  createHubSearch,
  createPageReader,
  createSearchTools,
  createWidgetComputer,
  type HomePage,
  type PageData,
  type ToolCallContext,
  type ToolHost,
  type WidgetData,
  widgetToolHost,
} from "@mosaic/agent";
import { ArtifactService } from "@mosaic/artifacts";
import { calendarSearch, createCalendarTools } from "@mosaic/calendar";
import { type Database, InjectPrisma } from "@mosaic/core";
import { createJobTools } from "@mosaic/jobs";
import { ModuleManager } from "@mosaic/module-runtime";
import { Injectable } from "@nestjs/common";

/** caches of the data computers live with the process */
@Injectable()
export class WidgetSources {
  readonly sources: ToolHost;
  readonly compute: (widget: AssembledWidget, context: ToolCallContext) => Promise<WidgetData>;
  readonly readPage: (page: HomePage, context: ToolCallContext) => Promise<PageData>;

  constructor(
    @InjectPrisma() prisma: Database,
    modules: ModuleManager,
    artifacts: ArtifactService,
  ) {
    const search = createHubSearch(modules, [
      ...coreSearchProviders(prisma, artifacts),
      calendarSearch(prisma),
    ]);
    this.sources = widgetToolHost(
      [...createSearchTools(search), ...createCalendarTools(prisma), ...createJobTools(prisma)],
      modules,
    );
    this.compute = createWidgetComputer(this.sources);
    this.readPage = createPageReader(this.sources);
  }
}
