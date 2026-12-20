import {
  CORE_SEARCH_SOURCES,
  coreSearchProviders,
  createHubSearch,
  type HubSearch,
} from "@mosaic/agent";
import { ArtifactService } from "@mosaic/artifacts";
import { calendarSearch } from "@mosaic/calendar";
import {
  type Database,
  Endpoint,
  InjectPrisma,
  openingShares,
  PERSON_READS,
  RequestContext,
} from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { Controller, Get, Query } from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";

const SearchQuerySchema = z.object({
  q: z.string().trim().min(1).max(200),
  limit: z.coerce.number().int().min(1).max(20).default(8),
});

const SearchHitSchema = z.object({
  /** the id inside the source: a record, message, artifact, event, memory path or job */
  id: z.string(),
  title: z.string(),
  snippet: z.string().optional(),
  /** the screen that opens it, e.g. `/m/notes/<id>` or `/c/<id>?message=<id>` */
  path: z.string().optional(),
  ref: z.object({ type: z.string(), id: z.string() }).optional(),
});

const SearchGroupSchema = z.object({
  source: z.enum(["module", ...CORE_SEARCH_SOURCES]),
  /** `<module>.<provider>` or `core.<source>` */
  provider: z.string(),
  /** the slug of the module, only when the source is a module */
  module: z.string().optional(),
  title: z.string(),
  hits: z.array(SearchHitSchema),
});

const SearchResultsSchema = z
  .object({ groups: z.array(SearchGroupSchema) })
  .meta({ id: "SearchResults" });

/** the same search as the `search` tool of the agent */
@TokenSection("modules")
@Controller("search")
export class SearchController {
  private readonly hub: HubSearch;

  constructor(
    modules: ModuleManager,
    artifacts: ArtifactService,
    @InjectPrisma() private readonly prisma: Database,
  ) {
    this.hub = createHubSearch(modules, [
      ...coreSearchProviders(prisma, artifacts),
      calendarSearch(prisma),
    ]);
  }

  @Get()
  @Endpoint({
    operationId: "search",
    summary: "Search the modules, chats, projects, artifacts, the calendar, memory files and jobs",
    response: SearchResultsSchema,
  })
  async search(
    @Query({ schema: SearchQuerySchema }) query: z.output<typeof SearchQuerySchema>,
  ): Promise<z.output<typeof SearchResultsSchema>> {
    const userId = RequestContext.userId();
    const owner = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    // what others shared is found too, and marked with its owner by the module that found it
    const groups = await openingShares(PERSON_READS, () =>
      this.hub.search(
        {
          userId,
          query: query.q,
          limit: query.limit,
          locale: owner.language,
          timeZone: owner.timezone,
        },
        // a project is a way into the chats, so a token needs the rights of chats to find one
        (source) => RequestContext.seesSection(source === "projects" ? "chats" : source),
      ),
    );
    return {
      groups: groups.flatMap((group): z.output<typeof SearchGroupSchema>[] => {
        if (group.source !== "module") return [group];
        const { slug, ...rest } = group;
        return RequestContext.seesModule(slug) ? [{ ...rest, module: slug }] : [];
      }),
    };
  }
}
