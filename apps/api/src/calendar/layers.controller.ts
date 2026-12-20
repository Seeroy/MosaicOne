import {
  CalendarErrors,
  LocalDateSchema,
  LocalDateTimeSchema,
  listLayers,
  loadLayerItems,
} from "@mosaic/calendar";
import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  Endpoint,
  InjectPrisma,
  RequestContext,
} from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";
import { calendarOwner } from "./calendar-owner.ts";

const LayerSchema = z
  .object({
    /** `<module>.<layer>`: what `hiddenLayers` of the settings and the change of an item name */
    key: z.string(),
    module: z.string(),
    moduleName: z.object({ ru: z.string(), en: z.string() }),
    title: z.string(),
    /** a colour token of the theme */
    color: z.string(),
    movable: z.boolean(),
    resizable: z.boolean(),
    completable: z.boolean(),
    /** drawn hatched, like time that was spent */
    hatched: z.boolean(),
  })
  .meta({ id: "CalendarLayer" });

const LayerListSchema = z
  .object({ layers: z.array(LayerSchema) })
  .meta({ id: "CalendarLayerList" });

const LayerItemSchema = z
  .object({
    layer: z.string(),
    /** the module's own id of the thing */
    id: z.string(),
    title: z.string(),
    /** `YYYY-MM-DDTHH:mm` on the owner's wall clock, or `YYYY-MM-DD` for an all-day item */
    start: z.string(),
    /** the same; for an all-day item the last day, inclusive */
    end: z.string(),
    allDay: z.boolean(),
    /** set only for things that can be done */
    done: z.boolean().optional(),
    /** `false` for an item that stays put although its layer is movable */
    movable: z.boolean().optional(),
    ref: z.object({ type: z.string(), id: z.string() }).optional(),
    /** buttons of the module on the card of the item, run as module actions */
    actions: z
      .array(
        z.object({
          label: z.string(),
          tool: z.string(),
          input: z.record(z.string(), z.json()).optional(),
        }),
      )
      .optional(),
    /** the in-app screen of the thing `ref` names, when its module shows one */
    link: z.string().optional(),
  })
  .meta({ id: "CalendarLayerItem" });

const LayerItemsSchema = z
  .object({
    timeZone: z.string(),
    items: z.array(LayerItemSchema),
    /** layers that did not answer in time or failed: their items are missing */
    failed: z.array(z.string()),
  })
  .meta({ id: "CalendarLayerItems" });

const ItemsQuery = z.object({
  /** the first day, `YYYY-MM-DD` on the owner's wall clock */
  from: LocalDateSchema,
  /** the last day, inclusive */
  to: LocalDateSchema,
  /** comma separated layer keys; every layer when left out */
  layers: z.string().max(2000).optional(),
});

const ChangeSchema = z
  .object({
    itemId: z.string().min(1).max(200),
    kind: z.enum(["move", "resize"]),
    allDay: z.boolean(),
    /** `YYYY-MM-DDTHH:mm` on the owner's wall clock, or `YYYY-MM-DD` when `allDay` */
    start: z.union([LocalDateTimeSchema, LocalDateSchema]),
    end: z.union([LocalDateTimeSchema, LocalDateSchema]),
  })
  .refine((value) => (value.allDay ? value.end >= value.start : value.end > value.start), {
    message: "The end is before the start",
    path: ["end"],
  })
  .meta({ id: "CalendarLayerChange" });

const CompletionSchema = z
  .object({ itemId: z.string().min(1).max(200), done: z.boolean() })
  .meta({ id: "CalendarLayerCompletion" });

const MAX_RANGE_DAYS = 400;

/** ADR-0019 */
@TokenSection("calendar")
@Controller("calendar/layers")
export class CalendarLayersController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
  ) {}

  @Get()
  @Endpoint({
    operationId: "listCalendarLayers",
    summary: "The layers of the active modules",
    response: LayerListSchema,
  })
  async layers(): Promise<z.output<typeof LayerListSchema>> {
    const { language } = await calendarOwner(this.prisma);
    return { layers: listLayers(this.modules, language) };
  }

  @Get("items")
  @Endpoint({
    operationId: "listCalendarLayerItems",
    summary: "What the layers put on the calendar in a period",
    response: LayerItemsSchema,
    errors: [CalendarErrors.CALENDAR_RANGE_TOO_WIDE],
  })
  async items(
    @Query({ schema: ItemsQuery }) query: z.output<typeof ItemsQuery>,
  ): Promise<z.output<typeof LayerItemsSchema>> {
    const days = (Date.parse(query.to) - Date.parse(query.from)) / 86_400_000 + 1;
    if (days < 1)
      throw new AppError(CommonErrors.VALIDATION_FAILED, {
        errors: [{ path: "to", message: "The end of the period is before its start" }],
      });
    if (days > MAX_RANGE_DAYS)
      throw new AppError(CalendarErrors.CALENDAR_RANGE_TOO_WIDE, {
        params: { days: MAX_RANGE_DAYS },
      });
    const known = listLayers(this.modules).map((layer) => layer.key);
    const asked = query.layers?.split(",");
    const keys = asked ? known.filter((key) => asked.includes(key)) : known;
    const owner = await calendarOwner(this.prisma);
    return {
      timeZone: owner.timeZone,
      ...(await loadLayerItems(this.modules, owner, query, keys)),
    };
  }

  @Audit({ action: "calendar.layer.change", category: "calendar", resourceType: "calendar_layer" })
  @Post(":layer/changes")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "changeCalendarLayerItem",
    summary: "Move or stretch an item of a layer; the module that owns it applies the change",
    status: HttpStatus.NO_CONTENT,
    errors: [CalendarErrors.CALENDAR_LAYER_READ_ONLY, CalendarErrors.CALENDAR_LAYER_FAILED],
  })
  async change(
    @Param("layer", { schema: z.string().max(120) }) key: string,
    @Body({ schema: ChangeSchema }) body: z.output<typeof ChangeSchema>,
  ): Promise<void> {
    const layer = listLayers(this.modules).find((item) => item.key === key);
    if (!layer) throw new AppError(CommonErrors.NOT_FOUND);
    if (body.kind === "move" ? !layer.movable : !layer.resizable)
      throw new AppError(CalendarErrors.CALENDAR_LAYER_READ_ONLY);
    const owner = await calendarOwner(this.prisma);
    RequestContext.auditNote({
      resourceId: key,
      resourceName: layer.title,
      moduleId: this.modules.contribution(layer.module)?.id ?? layer.module,
      details: { itemId: body.itemId, kind: body.kind, start: body.start, end: body.end },
    });
    try {
      await this.modules.changeCalendarLayer(key, body.kind, {
        userId: owner.userId,
        itemId: body.itemId,
        start: body.start,
        end: body.end,
        allDay: body.allDay,
        timeZone: owner.timeZone,
      });
    } catch (error: unknown) {
      throw new AppError(CalendarErrors.CALENDAR_LAYER_FAILED, {
        detail: error instanceof Error ? error.message : String(error),
      });
    }
  }

  @Audit({
    action: "calendar.layer.complete",
    category: "calendar",
    resourceType: "calendar_layer",
  })
  @Post(":layer/completions")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "completeCalendarLayerItem",
    summary: "Tick an item of a layer off, or take the tick back",
    status: HttpStatus.NO_CONTENT,
    errors: [CalendarErrors.CALENDAR_LAYER_READ_ONLY, CalendarErrors.CALENDAR_LAYER_FAILED],
  })
  async complete(
    @Param("layer", { schema: z.string().max(120) }) key: string,
    @Body({ schema: CompletionSchema }) body: z.output<typeof CompletionSchema>,
  ): Promise<void> {
    const layer = listLayers(this.modules).find((item) => item.key === key);
    if (!layer) throw new AppError(CommonErrors.NOT_FOUND);
    if (!layer.completable) throw new AppError(CalendarErrors.CALENDAR_LAYER_READ_ONLY);
    const owner = await calendarOwner(this.prisma);
    RequestContext.auditNote({
      resourceId: key,
      resourceName: layer.title,
      moduleId: this.modules.contribution(layer.module)?.id ?? layer.module,
      details: { itemId: body.itemId, done: body.done },
    });
    try {
      await this.modules.completeCalendarItem(key, {
        userId: owner.userId,
        itemId: body.itemId,
        done: body.done,
        timeZone: owner.timeZone,
      });
    } catch (error: unknown) {
      throw new AppError(CalendarErrors.CALENDAR_LAYER_FAILED, {
        detail: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
