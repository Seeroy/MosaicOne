import { randomUUID } from "node:crypto";
import { AppError, type Database } from "@mosaic/core";
import { z } from "zod";
import { type CoreTool, defineCoreTool } from "../../core-tools.ts";
import { AgentErrors } from "../../errors.ts";
import type { ToolCallContext, ToolHost } from "../../ports.ts";
import { HOME_BUILD_WIDGET, HOME_CHANGE_WIDGET, type ToolView } from "../../views.ts";
import { addBuilt, replaceBuilt, unpinView } from "../board.ts";
import { HOME_WIDGET_LIST } from "../board-tools.ts";
import { HOME_FORMS, type HomeModules, homeSideOf } from "../catalog.ts";
import { editHome, loadHome } from "../store.ts";
import { computeWidget, readToolOf } from "./compute.ts";
import { type AssembledWidget, AssembledWidgetSchema, WidgetBlockSchema } from "./definition.ts";
import { WIDGET_LIMITS } from "./limits.ts";

const VIEW_ID = "home.widget";

const SourceInput = z.object({
  as: z.string().describe("A short name the blocks use, such as `tasks`"),
  tool: z.string().describe("A read tool you can call yourself"),
  input: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      'Its arguments; a day is written {"$date":"today"|"weekStart"|"monthStart","days":-7}',
    ),
});

const Title = z.string().trim().min(1).max(WIDGET_LIMITS.titleChars);
const Every = z
  .number()
  .int()
  .min(WIDGET_LIMITS.minEveryMinutes)
  .max(WIDGET_LIMITS.maxEveryMinutes)
  .describe("Minutes between refreshes of an open screen");
const Sources = z.array(SourceInput).min(1).max(WIDGET_LIMITS.sources);
const Blocks = z.array(WidgetBlockSchema).min(1).max(WIDGET_LIMITS.blocks);

const LANGUAGE = `Call each read tool yourself first to see the shape of its answer. Blocks: number {label, value, unit?}, progress {label, value, max}, list {from, title, meta?, note?, where?, sort?, limit?, label?, empty?}, chart {kind, from, name, field?, agg?, where?, sort?, limit?, label?, unit?}, text {text}. A path is names and indexes joined by dots and starts with the name of a source (\`tasks.tasks\`); inside list items, \`field\`, \`name\`, \`where.field\` and \`sort.by\` are relative to the item. A value is {from, agg?: count|sum|avg|min|max, field?, join?, where?, divideBy?}. The value and the max of number and progress may instead be a formula {op: add|subtract|multiply|divide|percent, of: [2 to 4 of: a number, a value or one nested formula]}; percent is the first in the second times 100, a division by zero shows no value. \`join\` {from, on, equals, as} on a list, a chart or an aggregated value joins two lists: each item gets under \`as\` the first item of the list at \`from\` whose \`equals\` is the same as the item's \`on\`, or null, so texts and \`where\` read \`as.field\` (\`exists\` keeps only the matched). Texts substitute {path} or {path|format} with format number, integer, minor (money in minor units), date, time, datetime. There are no other expressions. Write labels in the owner's language and take dates from \`$date\`, never today's date as text.`;

const Built = z.object({ widgetId: z.string(), added: z.array(z.enum(HOME_FORMS)) });
const Changed = z.object({ previous: AssembledWidgetSchema });

/** computed before saving, so a definition that cannot work never reaches the screen (ADR-0049) */
export function createBuiltWidgetTools(
  prisma: Database,
  modules: HomeModules,
  sources: ToolHost,
): CoreTool[] {
  const checked = async (
    wanted: unknown,
    context: ToolCallContext,
  ): Promise<{ widget: AssembledWidget; view: ToolView }> => {
    const parsed = AssembledWidgetSchema.safeParse(wanted);
    if (!parsed.success) throw new Error(z.prettifyError(parsed.error));
    const widget = {
      ...parsed.data,
      sources: parsed.data.sources.map((source) => ({
        ...source,
        tool: readToolOf(sources, source.tool)?.name ?? source.tool,
      })),
    };
    const node = await computeWidget(sources, widget, context);
    return { widget, view: { id: VIEW_ID, params: { widgetId: widget.id }, widget: null, node } };
  };

  const find = async (widgetId: string): Promise<AssembledWidget> => {
    const state = await loadHome(prisma, homeSideOf(modules));
    const widget = state.built.find((item) => item.id === widgetId);
    if (!widget) throw new Error(`No assembled widget ${widgetId}, see ${HOME_WIDGET_LIST}`);
    return widget;
  };

  const build = defineCoreTool({
    name: HOME_BUILD_WIDGET,
    label: { ru: "Собрать виджет", en: "Assemble a widget" },
    description: `Make a widget of your own for the owner's main screen when no single view covers what they want. It calls read tools and draws their answers; the hub recomputes it without a model. It is shown in the chat as a preview, goes on the screen at once and can be undone. ${LANGUAGE}`,
    kind: "write",
    reversible: true,
    input: z.object({
      title: Title,
      sources: Sources,
      blocks: Blocks,
      everyMinutes: Every.optional(),
    }),
    run: async ({ title, sources: asked, blocks, everyMinutes }, context) => {
      const { widget, view } = await checked(
        {
          id: `own.${randomUUID()}`,
          title,
          everyMinutes: everyMinutes ?? WIDGET_LIMITS.defaultEveryMinutes,
          sources: asked.map((source) => ({ ...source, input: source.input ?? {} })),
          blocks,
        },
        context,
      );
      const side = homeSideOf(modules);
      const { result } = await editHome(prisma, context.userId, side, (state) => {
        const added = addBuilt(state, widget, side);
        if (!added) throw new AppError(AgentErrors.HOME_BOARD_FULL);
        return added;
      });
      return { widgetId: widget.id, title: widget.title, added: result.added, view };
    },
    undo: async (_input, context, output) => {
      const parsed = Built.safeParse(output);
      if (!parsed.success) return { undone: false };
      const side = homeSideOf(modules);
      await editHome(prisma, context.userId, side, (state) => ({
        state: unpinView(state, { ...parsed.data, created: true }, side),
      }));
      return { undone: true };
    },
  });

  const change = defineCoreTool({
    name: HOME_CHANGE_WIDGET,
    label: { ru: "Изменить виджет", en: "Change a widget" },
    about: async ({ widgetId, title }) => title ?? (await find(widgetId)).title,
    description: `Change an assembled widget by what the owner asked: pass only the parts that change, \`sources\` and \`blocks\` are replaced whole. Get its definition with ${HOME_WIDGET_LIST} first. Shown as a preview, applied at once and can be undone. The language is that of ${HOME_BUILD_WIDGET}.`,
    kind: "write",
    reversible: true,
    input: z.object({
      widgetId: z.string(),
      title: Title.optional(),
      sources: Sources.optional(),
      blocks: Blocks.optional(),
      everyMinutes: Every.optional(),
    }),
    run: async ({ widgetId, title, sources: asked, blocks, everyMinutes }, context) => {
      const previous = await find(widgetId);
      const { widget, view } = await checked(
        {
          ...previous,
          ...(title !== undefined && { title }),
          ...(everyMinutes !== undefined && { everyMinutes }),
          ...(blocks && { blocks }),
          ...(asked && {
            sources: asked.map((source) => ({ ...source, input: source.input ?? {} })),
          }),
        },
        context,
      );
      await editHome(prisma, context.userId, homeSideOf(modules), (state) => ({
        state: replaceBuilt(state, widget),
      }));
      return { widgetId, title: widget.title, previous, view };
    },
    undo: async (_input, context, output) => {
      const parsed = Changed.safeParse(output);
      if (!parsed.success) return { undone: false };
      await editHome(prisma, context.userId, homeSideOf(modules), (state) => ({
        state: replaceBuilt(state, parsed.data.previous),
      }));
      return { undone: true };
    },
  });

  return [build, change];
}
