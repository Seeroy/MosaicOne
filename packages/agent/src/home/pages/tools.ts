import { toLocale } from "@mosaic/i18n";
import { randomUUID } from "node:crypto";
import { AppError, type Database, requireRight } from "@mosaic/core";
import type { UiNode } from "@mosaic/renderer";
import { z } from "zod";
import { type CoreTool, defineCoreTool } from "../../core-tools.ts";
import { AgentErrors } from "../../errors.ts";
import type { ToolCallContext, ToolHost } from "../../ports.ts";
import { HOME_ADD_PAGE, type ToolView } from "../../views.ts";
import { readSources, readToolOf } from "../assembled/compute.ts";
import { WIDGET_LIMITS } from "../assembled/limits.ts";
import { forgetWidget } from "../arrange.ts";
import { putPage } from "../board.ts";
import { HOME_FORMS, type HomeModules, homeSideOf } from "../catalog.ts";
import { editHome } from "../store.ts";
import { findPage } from "./artifact.ts";
import { type HomePage, HomePageSchema, PageSourcesSchema } from "./definition.ts";
import { PAGE_LIMITS } from "./limits.ts";

const VIEW_ID = "home.page";

const DataInput = z.object({
  as: z.string().describe('The name the page asks for, `window.mosaic.data("name")`'),
  tool: z.string().describe("A read tool you can call yourself"),
  input: z
    .record(z.string(), z.unknown())
    .optional()
    .describe('Its fixed arguments; a day is written {"$date":"today","days":-7}'),
});

const Added = z.object({
  widgetId: z.string(),
  created: z.boolean(),
  added: z.array(z.enum(HOME_FORMS)),
  previous: HomePageSchema.nullable(),
});

const TEXTS = {
  ru: {
    placed: "Страница стоит виджетом на «Главной»",
    asks: "Просит читать",
    consent: "Данные появятся только после вашего разрешения на «Главной»",
    open: "Открыть «Главную»",
  },
  en: {
    placed: "The page is a widget on the home screen",
    asks: "Asks to read",
    consent: "It gets the data only after you allow it on the home screen",
    open: "Open the home screen",
  },
} as const;

/** A chat, Telegram and MCP run no HTML (ADR-0004): there the widget is a few lines and a link */
function pageView(page: HomePage, locale: string): ToolView {
  const texts = TEXTS[toLocale(locale)];
  const asked = page.sources.map((source) => source.tool).join(", ");
  const node: UiNode = {
    type: "card",
    title: page.title,
    children: [
      { type: "text", text: texts.placed },
      ...(asked === ""
        ? []
        : [{ type: "text" as const, text: `${texts.asks}: ${asked}. ${texts.consent}` }]),
    ],
    footer: { type: "link", label: texts.open, to: "/" },
  };
  return { id: VIEW_ID, params: { widgetId: page.id }, widget: null, node };
}

/** no tool can grant data access, only the owner does that on the screen (ADR-0055) */
export function createPageTools(
  prisma: Database,
  modules: HomeModules,
  sources: ToolHost,
): CoreTool[] {
  const checked = async (
    wanted: ReadonlyArray<z.output<typeof DataInput>>,
    context: ToolCallContext,
  ): Promise<HomePage["sources"]> => {
    const declared = wanted.map((source) => {
      const spec = readToolOf(sources, source.tool);
      if (!spec) throw new Error(`\`${source.tool}\` is not a read tool a widget may call`);
      return { as: source.as, tool: spec.name, input: source.input ?? {} };
    });
    const parsed = PageSourcesSchema.safeParse(declared);
    if (!parsed.success) throw new Error(z.prettifyError(parsed.error));
    // a call that cannot work is told now; the answers themselves are not handed back
    await readSources(sources, parsed.data, context);
    return parsed.data;
  };

  const add = defineCoreTool({
    name: HOME_ADD_PAGE,
    label: { ru: "HTML-виджет на «Главную»", en: "HTML widget on the home screen" },
    about: async ({ artifactId, title }) =>
      title ?? (await findPage(prisma, artifactId))?.title ?? null,
    description: `Put an HTML artifact on the owner's main screen as a widget that runs it, or change which data an already placed one asks for. Use it when they ask for it, or offer it after making a page worth keeping there. \`data\` declares the read tools whose answers the page may get, at most ${PAGE_LIMITS.sources}, with fixed arguments; the page asks only by name with \`window.mosaic.data("name")\` and gets nothing until the owner allows it on the main screen, which only they can do. Declare the least the page needs. Left out it keeps what was declared, [] asks for nothing. To change the page itself use artifact_update: a widget with data then needs the owner's permission again.`,
    kind: "write",
    reversible: true,
    input: z.object({
      artifactId: z.uuid(),
      title: z.string().trim().min(1).max(WIDGET_LIMITS.titleChars).optional(),
      data: z.array(DataInput).max(PAGE_LIMITS.sources).optional(),
    }),
    run: async ({ artifactId, title, data }, context) => {
      await requireRight(prisma, context.userId, "htmlWidgets");
      const source = await findPage(prisma, artifactId);
      if (!source) return { error: `No HTML artifact ${artifactId}, only a page can be a widget` };
      const declared = data === undefined ? undefined : await checked(data, context);
      const side = homeSideOf(modules);
      const { result } = await editHome(prisma, context.userId, side, (state) => {
        const known = state.pages.find((page) => page.artifactId === artifactId);
        const page = {
          id: known?.id ?? `own.${randomUUID()}`,
          artifactId,
          title: title ?? known?.title ?? source.title.slice(0, WIDGET_LIMITS.titleChars),
          sources: declared ?? known?.sources ?? [],
        };
        const put = putPage(state, page, side);
        if (!put) throw new AppError(AgentErrors.HOME_BOARD_FULL);
        return { ...put, page, previous: known ?? null };
      });
      return {
        widgetId: result.page.id,
        title: result.page.title,
        created: result.previous === null,
        added: result.added,
        previous: result.previous,
        ...(result.page.sources.length > 0 && {
          dataAccess: "waits for the owner to allow it on the main screen",
        }),
        view: pageView(result.page, context.locale),
      };
    },
    undo: async (_input, context, output) => {
      const parsed = Added.safeParse(output);
      if (!parsed.success) return { undone: false };
      const { widgetId, created, added, previous } = parsed.data;
      const side = homeSideOf(modules);
      await editHome(prisma, context.userId, side, (state) => {
        if (created) return { state: forgetWidget(state, widgetId, side) };
        const put = previous && putPage(state, previous, side);
        // a screen the call put the widget back on loses it again
        const kept = put ? put.state : state;
        return {
          state: {
            ...kept,
            wide: added.includes("wide")
              ? (kept.wide?.filter((item) => item.id !== widgetId) ?? null)
              : kept.wide,
            phone: added.includes("phone")
              ? (kept.phone?.filter((item) => item.id !== widgetId) ?? null)
              : kept.phone,
          },
        };
      });
      return { undone: true };
    },
  });

  return [add];
}
