import { AppError, type Database } from "@mosaic/core";
import { z } from "zod";
import { type CoreTool, defineCoreTool, grouped } from "../core-tools.ts";
import type { ToolHost } from "../ports.ts";
import { loadView, type ViewSource } from "../views.ts";
import { createBuiltWidgetTools } from "./assembled/tools.ts";
import { createBoardTools } from "./board-tools.ts";
import { MAX_WIDGET_TITLE, unpinView } from "./board.ts";
import { HOME_FORMS, type HomeModules, homeSideOf } from "./catalog.ts";
import { createPageTools } from "./pages/tools.ts";
import { pinToHome, widgetTitle } from "./pin.ts";
import { editHome } from "./store.ts";

export const HOME_ADD_WIDGET = "home_add_widget";

const Pin = z.object({
  widgetId: z.string(),
  created: z.boolean(),
  added: z.array(z.enum(HOME_FORMS)),
});

/** The main screen in words (ADR-0045): a view stays there as a widget that redraws without a model */
export function createHomeTools(
  prisma: Database,
  views: ViewSource,
  modules: HomeModules,
  /** the read tools an assembled widget may call */
  sources: ToolHost,
): CoreTool[] {
  const add = defineCoreTool({
    name: HOME_ADD_WIDGET,
    label: { ru: "Виджет на «Главную»", en: "Widget on the home screen" },
    description:
      "Pin a live view to the owner's main screen as a widget that stays there and refreshes by itself. `view` and `params` are the ones `show_view` takes, pick params that stay true tomorrow (a week or a list, not today's date). Use it only when they ask to keep or pin something on the main screen; `title` is a short name in their language.",
    kind: "write",
    reversible: true,
    input: z.object({
      view: z.string().min(1).describe("The id of the view, `<module>.<name>`"),
      params: z.record(z.string(), z.unknown()).optional(),
      title: z.string().trim().min(1).max(MAX_WIDGET_TITLE).optional(),
    }),
    run: async ({ view, params, title }, context) => {
      try {
        // a view that cannot be drawn must not become a widget that only ever shows an error
        const drawn = await loadView(views, view, params, context);
        const pinned = await pinToHome({ prisma, modules }, context.userId, {
          view,
          params: drawn.params,
          title: title ?? widgetTitle(views, drawn, context.locale),
        });
        return {
          widgetId: pinned.widget.id,
          title: pinned.widget.title,
          alreadyThere: pinned.added.length === 0,
          created: pinned.created,
          added: pinned.added,
        };
      } catch (error: unknown) {
        if (error instanceof AppError) return { error: error.message };
        throw error;
      }
    },
    undo: async (_input, context, output) => {
      const parsed = Pin.safeParse(output);
      if (!parsed.success) return { undone: false };
      const side = homeSideOf(modules);
      await editHome(prisma, context.userId, side, (state) => ({
        state: unpinView(state, parsed.data, side),
      }));
      return { undone: true };
    },
  });

  return grouped("home", [
    add,
    ...createBoardTools(prisma, modules),
    ...createBuiltWidgetTools(prisma, modules, sources),
    ...createPageTools(prisma, modules, sources),
  ]);
}
