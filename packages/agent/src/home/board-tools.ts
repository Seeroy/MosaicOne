import { toLocale } from "@mosaic/i18n";
import { AppError, type Database } from "@mosaic/core";
import { z } from "zod";
import { type CoreTool, defineCoreTool } from "../core-tools.ts";
import { AgentErrors } from "../errors.ts";
import { arrange, definitionOf, forgetWidget, putBack, type Spot, takeOff } from "./arrange.ts";
import { HomePlacementSchema, type HomeState, layoutOf } from "./board.ts";
import {
  HOME_COLUMNS,
  HOME_CORE_ABOUT,
  HOME_CORE_WIDGET_IDS,
  HOME_FORMS,
  type HomeForm,
  type HomeModules,
  homeSideOf,
  homeSlotWidgetsOf,
} from "./catalog.ts";
import { findPage } from "./pages/artifact.ts";
import { accessOf } from "./pages/grant.ts";
import { editHome, loadHome } from "./store.ts";

export const HOME_WIDGET_LIST = "home_widget_list";
const HOME_ARRANGE_WIDGET = "home_arrange_widget";
const HOME_REMOVE_WIDGET = "home_remove_widget";
const HOME_DELETE_WIDGET = "home_delete_widget";

const Screen = z
  .enum([...HOME_FORMS, "both"])
  .describe("`wide` is the computer, `phone` the phone; both unless they say which");

const formsOf = (screen: HomeForm | "both" | undefined): readonly HomeForm[] =>
  screen === undefined || screen === "both" ? HOME_FORMS : [screen];

const WidgetId = z.string().min(1).describe(`An id from ${HOME_WIDGET_LIST}`);

const Places = z.array(
  z.object({
    form: z.enum(HOME_FORMS),
    item: HomePlacementSchema.nullable(),
    index: z.number().int(),
  }),
);

const Moved = z.object({ widgetId: z.string(), previous: Places });

const TEXTS = {
  ru: (title: string) =>
    `Удалить виджет «${title}» совсем: с обоих экранов и из каталога. Вернуть его будет нельзя`,
  en: (title: string) =>
    `Delete the widget “${title}” for good, from both screens and the catalog. It cannot be brought back`,
} as const;

const missing = (widgetId: string): { error: string } => ({
  error: `No widget ${widgetId}, see ${HOME_WIDGET_LIST}`,
});

/** Whether the id names something the board can hold now: of the core, of a module or of the owner */
const isKnown = (state: HomeState, modules: HomeModules, id: string): boolean =>
  HOME_CORE_WIDGET_IDS.some((core) => core === id) ||
  homeSlotWidgetsOf(modules).includes(id) ||
  definitionOf(state, id) !== null;

/** The board as a whole in words: what stands on it, and moving, removing and deleting widgets (ADR-0060) */
export function createBoardTools(prisma: Database, modules: HomeModules): CoreTool[] {
  const load = (): Promise<HomeState> => loadHome(prisma, homeSideOf(modules));

  // a widget of the core or of a module has no title of its own, its id says nothing to the owner
  const titleOfWidget = async (widgetId: string): Promise<string | null> =>
    definitionOf(await load(), widgetId)?.widget.title ?? null;

  const pagesOf = (state: HomeState) =>
    Promise.all(
      state.pages.map(async (page) => {
        const source = await findPage(prisma, page.artifactId);
        const grant = await prisma.pageGrant.findFirst({ where: { artifactId: page.artifactId } });
        return {
          widgetId: page.id,
          title: page.title,
          artifactId: page.artifactId,
          data: page.sources,
          dataAccess: source ? accessOf(page, source.versionId, grant) : "the page is gone",
        };
      }),
    );

  const list = defineCoreTool({
    name: HOME_WIDGET_LIST,
    label: { ru: "Смотрю «Главную»", en: "Look at the home screen" },
    about: () => null,
    description:
      "The owner's main screen: what stands on the wide and the phone layout in order, with ids and sizes, the other widgets that can be put there, and their own widgets (assembled ones, pinned views, HTML pages). With `widgetId` the whole definition of an assembled one, read it before changing it.",
    kind: "read",
    input: z.object({ widgetId: z.string().optional() }),
    run: async ({ widgetId }) => {
      const state = await load();
      if (widgetId !== undefined) {
        const widget = state.built.find((item) => item.id === widgetId);
        return widget ? { widget } : missing(widgetId);
      }
      const side = homeSideOf(modules);
      const screen = (form: HomeForm) =>
        layoutOf(state, form, side).map(({ id, w, h }) => ({ widgetId: id, w, h }));
      return {
        screens: { wide: screen("wide"), phone: screen("phone") },
        columns: HOME_COLUMNS,
        catalog: [
          ...HOME_CORE_WIDGET_IDS.map((id) => ({ widgetId: id, about: HOME_CORE_ABOUT[id] })),
          ...homeSlotWidgetsOf(modules).map((id) => ({ widgetId: id, about: "of a module" })),
        ],
        assembled: state.built.map((widget) => ({
          widgetId: widget.id,
          title: widget.title,
          everyMinutes: widget.everyMinutes,
          tools: widget.sources.map((source) => source.tool),
        })),
        pages: await pagesOf(state),
        pinned: state.own.map((widget) => ({
          widgetId: widget.id,
          title: widget.title,
          view: widget.view,
        })),
      };
    },
  });

  const undoPlaces = async (userId: string, output: unknown): Promise<{ undone: boolean }> => {
    const parsed = Moved.safeParse(output);
    if (!parsed.success) return { undone: false };
    const side = homeSideOf(modules);
    await editHome(prisma, userId, side, (state) => ({
      state: putBack(state, parsed.data.widgetId, parsed.data.previous, side),
    }));
    return { undone: true };
  };

  const move = defineCoreTool({
    name: HOME_ARRANGE_WIDGET,
    label: { ru: "Переставить виджет", en: "Arrange a widget" },
    about: ({ widgetId }) => titleOfWidget(widgetId),
    description: `Move or resize a widget of the main screen, or put one from the catalog on it. Say where with one of \`to\`, \`before\` or \`after\`; \`width\` is in columns (up to ${HOME_COLUMNS.wide} on the wide screen, ${HOME_COLUMNS.phone} on the phone), \`height\` in rows, 0 as tall as the content. Applied at once and can be undone. Read ${HOME_WIDGET_LIST} first.`,
    kind: "write",
    reversible: true,
    input: z
      .object({
        widgetId: WidgetId,
        screen: Screen.optional(),
        to: z.enum(["start", "end"]).optional(),
        before: z.string().optional().describe("The id of the widget it goes in front of"),
        after: z.string().optional().describe("The id of the widget it goes behind"),
        width: z.number().int().min(1).max(HOME_COLUMNS.wide).optional(),
        height: z.number().int().min(0).max(4).optional(),
      })
      .refine(
        ({ to, before, after }) =>
          [to, before, after].filter((value) => value !== undefined).length <= 1,
        { message: "Only one of `to`, `before` and `after`" },
      ),
    run: async ({ widgetId, screen, to, before, after, width, height }, context) => {
      const spot: Spot | undefined = to
        ? { to }
        : before !== undefined
          ? { before }
          : after !== undefined
            ? { after }
            : undefined;
      if (before === widgetId || after === widgetId)
        return { error: "A widget cannot stand beside itself" };
      if (!isKnown(await load(), modules, widgetId)) return missing(widgetId);
      const side = homeSideOf(modules);
      const { result } = await editHome(prisma, context.userId, side, (state) => {
        const arranged = arrange(
          state,
          { widgetId, forms: formsOf(screen), spot, width, height },
          side,
        );
        return { state: arranged.kind === "arranged" ? arranged.state : state, arranged };
      });
      const { arranged } = result;
      switch (arranged.kind) {
        case "full":
          throw new AppError(AgentErrors.HOME_BOARD_FULL);
        case "noNeighbour":
          return { error: `\`${arranged.id}\` is not on the ${arranged.form} screen` };
        case "arranged":
          return { widgetId, previous: arranged.previous };
        default:
          return arranged satisfies never;
      }
    },
    undo: (_input, context, output) => undoPlaces(context.userId, output),
  });

  const remove = defineCoreTool({
    name: HOME_REMOVE_WIDGET,
    label: { ru: "Убрать виджет с «Главной»", en: "Take a widget off the home screen" },
    about: ({ widgetId }) => titleOfWidget(widgetId),
    description: `Take a widget off the owner's main screen. It stays in the catalog and can be put back, a widget of their own too. Applied at once and can be undone. To delete a widget of their own for good use ${HOME_DELETE_WIDGET}.`,
    kind: "write",
    reversible: true,
    input: z.object({ widgetId: WidgetId, screen: Screen.optional() }),
    run: async ({ widgetId, screen }, context) => {
      const side = homeSideOf(modules);
      const { result } = await editHome(prisma, context.userId, side, (state) =>
        takeOff(state, widgetId, formsOf(screen), side),
      );
      if (result.previous.length === 0)
        return { error: `\`${widgetId}\` is not on that screen, see ${HOME_WIDGET_LIST}` };
      return { widgetId, previous: result.previous };
    },
    undo: (_input, context, output) => undoPlaces(context.userId, output),
  });

  const destroy = defineCoreTool({
    name: HOME_DELETE_WIDGET,
    label: { ru: "Удалить виджет", en: "Delete a widget" },
    about: ({ widgetId }) => titleOfWidget(widgetId),
    description: `Delete a widget of the owner's own for good: an assembled one, a pinned view or an HTML widget with its permission to read data. The artifact of a page and what it saved stay. Only when they ask to delete it, otherwise ${HOME_REMOVE_WIDGET}.`,
    kind: "destructive",
    input: z.object({ widgetId: WidgetId }),
    preview: async ({ widgetId }, context) => {
      const found = definitionOf(await load(), widgetId);
      if (!found) throw new Error(`No widget of their own ${widgetId}, see ${HOME_WIDGET_LIST}`);
      const text = TEXTS[toLocale(context.locale)];
      return { kind: "summary", text: text(found.widget.title) };
    },
    run: async ({ widgetId }, context) => {
      const side = homeSideOf(modules);
      const { result } = await editHome(prisma, context.userId, side, (state) => {
        const found = definitionOf(state, widgetId);
        // a widget of the core or of a module has no definition of its own to delete
        return { state: found ? forgetWidget(state, widgetId, side) : state, found };
      });
      return result.found ? { widgetId, title: result.found.widget.title } : missing(widgetId);
    },
  });

  return [list, move, remove, destroy];
}
