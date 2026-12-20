import { randomUUID } from "node:crypto";
import {
  accessOf,
  AgentErrors,
  digestOf,
  editHome,
  findPage,
  grantPage,
  type HomePage,
  homeSideOf,
  loadHome,
  putPage,
  readToolOf,
  revokePage,
  WIDGET_LIMITS,
} from "@mosaic/agent";
import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  Endpoint,
  InjectPrisma,
  RateLimiter,
  RequestContext,
  requireRight,
} from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { HomeBoards } from "./home-boards.ts";
import { PinnedSchema } from "./home.schemas.ts";
import {
  AllowPageBodySchema,
  HomePageDataSchema,
  HomePageStatusSchema,
  PageDataQuerySchema,
  PinPageBodySchema,
} from "./pages.schemas.ts";
import { WidgetSources } from "./widget-sources.ts";

const widgetId = z.string().regex(/^own\.[0-9a-f-]{36}$/);

const READ_LIMIT = { name: "page-data", max: 60, windowSeconds: 60 } as const;

type Status = z.output<typeof HomePageStatusSchema>;

/** browser session only: no token or agent tool may allow a page to read data (ADR-0055) */
@SessionOnly()
@Controller("home/pages")
export class HomePagesController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
    private readonly widgets: WidgetSources,
    private readonly boards: HomeBoards,
    private readonly limiter: RateLimiter,
  ) {}

  private async widget(id: string): Promise<HomePage> {
    const state = await loadHome(this.prisma, homeSideOf(this.modules));
    const widget = state.pages.find((item) => item.id === id);
    if (!widget) throw new AppError(CommonErrors.NOT_FOUND);
    return widget;
  }

  private allowed(): Promise<void> {
    return requireRight(this.prisma, RequestContext.userId(), "htmlWidgets");
  }

  private async status(widget: HomePage): Promise<Status> {
    const page = await findPage(this.prisma, widget.artifactId);
    const grant = await this.prisma.pageGrant.findFirst({
      where: { artifactId: widget.artifactId },
    });
    const access = accessOf(widget, page?.versionId ?? "", grant);
    return {
      widgetId: widget.id,
      artifactId: widget.artifactId,
      title: widget.title,
      page: page && { versionId: page.versionId, version: page.version, html: page.html },
      requests: widget.sources.map(({ as, tool, input }) => ({
        as,
        tool,
        module: tool.includes(".") ? (tool.split(".")[0] ?? null) : null,
        input,
        unavailable: readToolOf(this.widgets.sources, tool) === undefined,
      })),
      digest: digestOf(widget.sources),
      access,
      changed: access === "needed" && grant !== null,
    };
  }

  @Audit({ action: "home.page.pin", category: "settings", resourceType: "home_layout" })
  @Post()
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "pinHomePage",
    summary: "Keep an HTML artifact on the main screen as a widget, without any access to data",
    status: HttpStatus.OK,
    response: PinnedSchema,
    errors: [CommonErrors.NOT_FOUND, AgentErrors.PAGE_NOT_HTML, AgentErrors.HOME_BOARD_FULL],
  })
  async pin(
    @Body({ schema: PinPageBodySchema }) body: z.output<typeof PinPageBodySchema>,
  ): Promise<z.output<typeof PinnedSchema>> {
    await this.allowed();
    const artifact = await this.prisma.artifact.findFirst({
      where: { id: body.artifactId, deletedAt: null, memoryPath: null },
      select: { kind: true },
    });
    if (!artifact) throw new AppError(CommonErrors.NOT_FOUND);
    const source = await findPage(this.prisma, body.artifactId);
    if (!source) throw new AppError(AgentErrors.PAGE_NOT_HTML);
    const side = homeSideOf(this.modules);
    const { before, result } = await editHome(
      this.prisma,
      RequestContext.userId(),
      side,
      (state) => {
        const known = state.pages.find((item) => item.artifactId === body.artifactId);
        const widget = known ?? {
          id: `own.${randomUUID()}`,
          artifactId: body.artifactId,
          title: source.title.slice(0, WIDGET_LIMITS.titleChars),
          sources: [],
        };
        const put = putPage(state, widget, side);
        if (!put) throw new AppError(AgentErrors.HOME_BOARD_FULL);
        return { ...put, widget };
      },
    );
    RequestContext.auditNote({ resourceName: result.widget.title });
    return {
      widgetId: result.widget.id,
      title: result.widget.title,
      alreadyThere: result.added.length === 0,
      previous: before,
      board: this.boards.board(result.state),
    };
  }

  @Get(":id")
  @Endpoint({
    operationId: "getHomePage",
    summary: "An HTML widget: the latest page, the data it asks for and whether it is allowed",
    response: HomePageStatusSchema,
    errors: [CommonErrors.NOT_FOUND],
  })
  async get(@Param("id", { schema: widgetId }) id: string): Promise<Status> {
    await this.allowed();
    return this.status(await this.widget(id));
  }

  @Audit({ action: "home.page.allow", category: "security", resourceType: "home_page" })
  @Post(":id/access")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "allowHomePage",
    summary: "The owner lets the shown version of a page read the listed data",
    status: HttpStatus.OK,
    response: HomePageStatusSchema,
    errors: [
      CommonErrors.NOT_FOUND,
      AgentErrors.PAGE_ACCESS_OUTDATED,
      AgentErrors.HOME_WIDGET_SOURCE_UNAVAILABLE,
    ],
  })
  async allow(
    @Param("id", { schema: widgetId }) id: string,
    @Body({ schema: AllowPageBodySchema }) body: z.output<typeof AllowPageBodySchema>,
  ): Promise<Status> {
    await this.allowed();
    const widget = await grantPage(
      this.prisma,
      this.widgets.sources,
      RequestContext.userId(),
      homeSideOf(this.modules),
      id,
      body,
    );
    RequestContext.auditNote({
      resourceName: widget.title,
      details: { artifactId: widget.artifactId, versionId: body.versionId, data: widget.sources },
    });
    return this.status(widget);
  }

  @Audit({ action: "home.page.revoke", category: "security", resourceType: "home_page" })
  @Delete(":id/access")
  @Endpoint({
    operationId: "revokeHomePage",
    summary: "Take the access to data away from an HTML widget",
    status: HttpStatus.OK,
    response: HomePageStatusSchema,
    errors: [CommonErrors.NOT_FOUND],
  })
  async revoke(@Param("id", { schema: widgetId }) id: string): Promise<Status> {
    const widget = await this.widget(id);
    await revokePage(this.prisma, widget.artifactId);
    RequestContext.auditNote({ resourceName: widget.title });
    return this.status(widget);
  }

  @Get(":id/data")
  @Endpoint({
    operationId: "readHomePageData",
    summary: "The answers of the declared read tools, for the allowed version of a page only",
    description:
      "A failure of a tool is not a failure of the request: it comes as `problem` beside the last answers that worked.",
    response: HomePageDataSchema,
    errors: [CommonErrors.NOT_FOUND, AgentErrors.PAGE_ACCESS_OUTDATED, CommonErrors.RATE_LIMITED],
  })
  async data(
    @Param("id", { schema: widgetId }) id: string,
    @Query({ schema: PageDataQuerySchema }) query: z.output<typeof PageDataQuerySchema>,
  ): Promise<z.output<typeof HomePageDataSchema>> {
    await this.allowed();
    const widget = await this.widget(id);
    // the consent is asked at every reading, a cache of answers never stands in for it
    const status = await this.status(widget);
    if (status.access !== "granted" || status.page?.versionId !== query.versionId)
      throw new AppError(AgentErrors.PAGE_ACCESS_OUTDATED);
    const userId = RequestContext.userId();
    const hit = await this.limiter.hit(READ_LIMIT, `${userId}:${widget.id}`);
    if (!hit.allowed) {
      throw new AppError(CommonErrors.RATE_LIMITED, {
        params: { retryAfterSeconds: hit.retryAfterSeconds },
      });
    }
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const read = await this.widgets.readPage(widget, {
      userId,
      locale: user.language,
      timeZone: user.timezone,
    });
    return {
      data: read.value,
      problem: read.problem,
      computedAt: read.computedAt,
      floorSeconds: WIDGET_LIMITS.floorMs / 1000,
    };
  }
}
