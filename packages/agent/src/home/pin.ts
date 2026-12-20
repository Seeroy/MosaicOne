import { toLocale } from "@mosaic/i18n";
import { randomUUID } from "node:crypto";
import { AppError, type Database } from "@mosaic/core";
import { AgentErrors } from "../errors.ts";
import type { ToolCallContext } from "../ports.ts";
import { loadView, type ToolView, type ViewSource } from "../views.ts";
import { askedModel, TIMED_OUT, withinWidgetRun } from "./assembled/bounded.ts";
import { WIDGET_LIMITS } from "./assembled/limits.ts";
import {
  type HomeChange,
  HomeViewParamsSchema,
  MAX_WIDGET_TITLE,
  type Pinned,
  pinView,
  unpinView,
} from "./board.ts";
import { type HomeModules, homeSideOf } from "./catalog.ts";
import { editHome } from "./store.ts";

/** Draws a pinned view as the main screen does: bounded in time and without a model */
export async function drawPinned(
  views: ViewSource,
  view: string,
  params: unknown,
  context: ToolCallContext,
): Promise<ToolView> {
  let drawn: ToolView | typeof TIMED_OUT;
  try {
    drawn = await withinWidgetRun(
      () => loadView(views, view, params, context),
      WIDGET_LIMITS.sourceTimeoutMs,
    );
  } catch (error: unknown) {
    if (askedModel(error))
      throw new AppError(AgentErrors.AI_REFUSED_IN_WIDGET, { params: { tool: view } });
    throw new AppError(AgentErrors.VIEW_UNAVAILABLE, { cause: error });
  }
  if (drawn === TIMED_OUT)
    throw new AppError(AgentErrors.HOME_WIDGET_TOO_SLOW, { params: { tool: view } });
  return drawn;
}

/** What a widget is called: the name its view is registered with, else the heading of what it draws */
export function widgetTitle(views: ViewSource, view: ToolView, locale: string): string {
  const registered = views
    .contributions()
    .flatMap((contribution) => [...contribution.views])
    .find((candidate) => candidate.id === view.id)?.title;
  const named = registered?.[toLocale(locale)];
  const heading = "title" in view.node ? view.node.title : undefined;
  const title = named ?? (typeof heading === "string" ? heading : "");
  return (title.trim() || view.id).slice(0, MAX_WIDGET_TITLE);
}

/** Keeps a view on the main screen as the owner's own widget (ADR-0045) */
export async function pinToHome(
  deps: { prisma: Database; modules: HomeModules },
  userId: string,
  wanted: { view: string; params: unknown; title: string },
): Promise<Pinned & { previous: HomeChange }> {
  const side = homeSideOf(deps.modules);
  const params = HomeViewParamsSchema.safeParse(wanted.params ?? {});
  if (!params.success) throw new AppError(AgentErrors.VIEW_UNAVAILABLE);
  const widget = {
    id: `own.${randomUUID()}`,
    view: wanted.view,
    params: params.data,
    title: wanted.title,
  };
  const { before, result } = await editHome(deps.prisma, userId, side, (state) => {
    const pinned = pinView(state, widget, side);
    if (!pinned) throw new AppError(AgentErrors.HOME_BOARD_FULL);
    return pinned;
  });
  return { ...result, previous: before };
}

/** Takes back one pin made by `pinToHome`; what the owner arranged since stays */
export async function unpinFromHome(
  deps: { prisma: Database; modules: HomeModules },
  userId: string,
  pin: Parameters<typeof unpinView>[1],
): Promise<void> {
  const side = homeSideOf(deps.modules);
  await editHome(deps.prisma, userId, side, (state) => ({ state: unpinView(state, pin, side) }));
}
