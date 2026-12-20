import {
  AgentErrors,
  canSaveSources,
  changeHome,
  drawPinned,
  editHome,
  editWidget,
  type HomeChange,
  HomeChangeSchema,
  homeSideOf,
  type HomeWidgetEdit,
  HomeWidgetEditSchema,
  loadHome,
  type ViewSource,
  WIDGET_LIMITS,
} from "@mosaic/agent";
import { PrismaToolCalls } from "@mosaic/agent/tool-calls";
import { withCalendarViews } from "@mosaic/calendar";
import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  diffChanges,
  Endpoint,
  hasRight,
  InjectPrisma,
  RequestContext,
  rightRefusal,
} from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put } from "@nestjs/common";
import { z } from "zod";
import { toolCallView } from "../agent/tool-call-view.ts";
import { ToolCallViewSchema } from "../agent/agent.schemas.ts";
import { TokenSection } from "../auth/token-scope.ts";
import {
  HomeBoardSchema,
  HomeEditedSchema,
  HomeWidgetDataSchema,
  HomeWidgetNodeSchema,
  PinBodySchema,
  PinnedSchema,
} from "./home.schemas.ts";
import { HomeBoards } from "./home-boards.ts";
import { pinShownView } from "./pin-shown.ts";
import { WidgetSources } from "./widget-sources.ts";
import { currentToolContext } from "../auth/tool-context.ts";

const MAX_DRAFTS = 50;

const DraftsSchema = z
  .object({
    drafts: z.array(
      z.object({
        call: ToolCallViewSchema,
        /** the chat the card sits in */
        conversationId: z.uuid(),
        createdAt: z.date(),
      }),
    ),
  })
  .meta({ id: "HomeDrafts" });

const ownId = z.string().regex(/^own\.[0-9a-f-]{36}$/);

type Board = z.output<typeof HomeBoardSchema>;

@Controller("home")
export class HomeController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
    private readonly widgets: WidgetSources,
    private readonly boards: HomeBoards,
  ) {}

  private views(): ViewSource {
    return withCalendarViews(this.prisma, this.modules);
  }

  /** from all chats, for the banner of the main screen and "Today" */
  @TokenSection("chats")
  @Get("drafts")
  @Endpoint({
    operationId: "listHomeDrafts",
    summary: "Drafts, plans and questions of the agent that wait for the owner, newest first",
    response: DraftsSchema,
  })
  async drafts(): Promise<z.output<typeof DraftsSchema>> {
    const rows = await this.prisma.toolCall.findMany({
      where: { status: "pending" },
      orderBy: { createdAt: "desc" },
      take: MAX_DRAFTS,
      include: { run: { select: { conversationId: true } } },
    });
    const views = new Map(
      new PrismaToolCalls(this.prisma).viewRows(rows).map((view) => [view.id, view]),
    );
    return {
      drafts: rows.flatMap((row) => {
        const view = views.get(row.id);
        return view && view.status === "pending"
          ? [
              {
                call: toolCallView(view),
                conversationId: row.run.conversationId,
                createdAt: row.createdAt,
              },
            ]
          : [];
      }),
    };
  }

  @TokenSection("settings")
  @Get("layout")
  @Endpoint({
    operationId: "getHomeLayout",
    summary: "The widgets of the main screen on a wide screen and on a phone",
    response: HomeBoardSchema,
  })
  async layout(): Promise<Board> {
    return this.boards.board(await loadHome(this.prisma, homeSideOf(this.modules)));
  }

  @Audit({ action: "home.layout.update", category: "settings", resourceType: "home_layout" })
  @TokenSection("settings")
  @Put("layout")
  @Endpoint({
    operationId: "updateHomeLayout",
    summary:
      "Change the main screen: a layout, its reset to the default, or the owner's own widgets",
    description:
      "A part left out stays as it is, a layout set to null goes back to the default one.",
    response: HomeBoardSchema,
    errors: [AgentErrors.HOME_WIDGET_TOOL_NOT_READ],
  })
  async update(@Body({ schema: HomeChangeSchema }) body: HomeChange): Promise<Board> {
    const pages = await hasRight(this.prisma, RequestContext.userId(), "htmlWidgets");
    const { before, result } = await editHome(
      this.prisma,
      RequestContext.userId(),
      homeSideOf(this.modules),
      (state) => {
        // what is stored already stays savable, even if its module has since turned a tool into a write
        const kept = new Set(
          state.built.map((widget) => JSON.stringify([widget.id, widget.sources])),
        );
        for (const page of state.pages) kept.add(JSON.stringify([page.id, page.sources]));
        const added = [...(body.built ?? []), ...(body.pages ?? [])].filter(
          (widget) => !kept.has(JSON.stringify([widget.id, widget.sources])),
        );
        // what stands on the screen may be rearranged or taken down, only a new page asks for the right
        const known = new Set(state.pages.map((page) => page.artifactId));
        if (!pages && body.pages?.some((page) => !known.has(page.artifactId)))
          throw rightRefusal("htmlWidgets");
        if (!canSaveSources(this.widgets.sources, this.modules, added))
          throw new AppError(AgentErrors.HOME_WIDGET_TOOL_NOT_READ);
        return { state: changeHome(state, body) };
      },
    );
    RequestContext.auditNote({ changes: diffChanges({ ...before }, { ...result.state }) });
    return this.boards.board(result.state);
  }

  @Audit({ action: "home.widget.pin", category: "settings", resourceType: "home_layout" })
  @TokenSection("chats")
  @Post("widgets")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "pinHomeWidget",
    summary: "Keep a view a chat showed on the main screen as the owner's own widget",
    status: HttpStatus.OK,
    response: PinnedSchema,
    errors: [CommonErrors.NOT_FOUND, AgentErrors.VIEW_UNAVAILABLE, AgentErrors.HOME_BOARD_FULL],
  })
  async pin(
    @Body({ schema: PinBodySchema }) body: z.output<typeof PinBodySchema>,
  ): Promise<z.output<typeof PinnedSchema>> {
    const pinned = await pinShownView(
      { prisma: this.prisma, modules: this.modules },
      await currentToolContext(this.prisma),
      body.toolCallId,
    );
    RequestContext.auditNote({ resourceName: pinned.widget.title });
    return {
      widgetId: pinned.widget.id,
      title: pinned.widget.title,
      alreadyThere: pinned.added.length === 0,
      previous: pinned.previous,
      board: this.boards.board(pinned.state),
    };
  }

  @Audit({ action: "home.widget.update", category: "settings", resourceType: "home_layout" })
  @TokenSection("settings")
  @Put("widgets/:id")
  @Endpoint({
    operationId: "updateHomeWidget",
    summary: "Rename a widget of the owner's own, set the parameters of a view or the refresh",
    description:
      "New parameters of a pinned view are saved only if the view can be drawn with them, without a model.",
    response: HomeEditedSchema,
    errors: [
      CommonErrors.NOT_FOUND,
      CommonErrors.VALIDATION_FAILED,
      AgentErrors.VIEW_UNAVAILABLE,
      AgentErrors.AI_REFUSED_IN_WIDGET,
      AgentErrors.HOME_WIDGET_TOO_SLOW,
    ],
  })
  async edit(
    @Param("id", { schema: ownId }) id: string,
    @Body({ schema: HomeWidgetEditSchema }) body: HomeWidgetEdit,
  ): Promise<z.output<typeof HomeEditedSchema>> {
    const owner = await currentToolContext(this.prisma);
    const side = homeSideOf(this.modules);
    const pinned = (await loadHome(this.prisma, side)).own.find((item) => item.id === id);
    // drawn outside the lock of the screen: a view may take seconds
    if (pinned && body.params) await drawPinned(this.views(), pinned.view, body.params, owner);
    const { before, result } = await editHome(this.prisma, owner.userId, side, (state) => {
      const edited = editWidget(state, id, body);
      if (edited.kind === "missing") throw new AppError(CommonErrors.NOT_FOUND);
      if (edited.kind === "refused")
        throw new AppError(CommonErrors.VALIDATION_FAILED, {
          errors: [{ path: edited.field, message: "This widget cannot take it" }],
        });
      return edited;
    });
    RequestContext.auditNote({
      resourceName: result.title,
      changes: diffChanges({ ...before }, { ...result.state }),
    });
    return { previous: before, board: this.boards.board(result.state) };
  }

  /** The sources of such a widget may read anything the agent reads, so a token needs what a chat needs */
  @TokenSection("chats", "read")
  @Get("widgets/:id/data")
  @Endpoint({
    operationId: "readHomeWidget",
    summary: "The data of an assembled widget, computed from its read tools, no model takes part",
    description:
      "A failure of the data is not a failure of the request: it comes as `problem` beside the last drawing that worked.",
    response: HomeWidgetDataSchema,
    errors: [CommonErrors.NOT_FOUND],
  })
  async data(
    @Param("id", { schema: ownId }) id: string,
  ): Promise<z.output<typeof HomeWidgetDataSchema>> {
    const state = await loadHome(this.prisma, homeSideOf(this.modules));
    const widget = state.built.find((item) => item.id === id);
    if (!widget) throw new AppError(CommonErrors.NOT_FOUND);
    const data = await this.widgets.compute(widget, await currentToolContext(this.prisma));
    return {
      node: data.node && { ...data.node },
      problem: data.problem,
      computedAt: data.computedAt,
      floorSeconds: WIDGET_LIMITS.floorMs / 1000,
    };
  }

  /** The views of the calendar hold the data of every module, so a token needs that section to read one */
  @TokenSection("calendar", "read")
  @Get("widgets/:id/view")
  @Endpoint({
    operationId: "renderHomeWidget",
    summary: "Draw one of the owner's own widgets with fresh data, no model takes part",
    response: HomeWidgetNodeSchema,
    errors: [
      CommonErrors.NOT_FOUND,
      AgentErrors.VIEW_UNAVAILABLE,
      AgentErrors.AI_REFUSED_IN_WIDGET,
      AgentErrors.HOME_WIDGET_TOO_SLOW,
    ],
  })
  async render(
    @Param("id", { schema: ownId }) id: string,
  ): Promise<z.output<typeof HomeWidgetNodeSchema>> {
    const state = await loadHome(this.prisma, homeSideOf(this.modules));
    const widget = state.own.find((item) => item.id === id);
    if (!widget) throw new AppError(CommonErrors.NOT_FOUND);
    const view = await drawPinned(
      this.views(),
      widget.view,
      widget.params,
      await currentToolContext(this.prisma),
    );
    return { node: { ...view.node } };
  }
}
