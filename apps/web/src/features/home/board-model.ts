import type { HomeBoard, HomeChange, HomePlacement } from "@mosaic/api-client";
import type { BentoForm } from "@mosaic/ui/components/bento-board";
import type { BentoSize } from "@mosaic/ui/lib/bento";
import { moveWidget } from "./home-model";

/** Widgets not drawn now, e.g. of a disabled module, keep their place */
export function reorderShown(
  layout: readonly HomePlacement[],
  shown: readonly string[],
): HomePlacement[] {
  const byId = new Map(layout.map((item) => [item.id, item]));
  const drawn = new Set(shown);
  let next = 0;
  return layout.map((item) =>
    drawn.has(item.id) ? (byId.get(shown[next++] ?? item.id) ?? item) : item,
  );
}

export const stepWidget = (
  layout: readonly HomePlacement[],
  shown: readonly string[],
  id: string,
  by: -1 | 1,
): HomePlacement[] => reorderShown(layout, moveWidget(shown, id, by));

export const resizeWidget = (
  layout: readonly HomePlacement[],
  id: string,
  size: BentoSize,
): HomePlacement[] => layout.map((item) => (item.id === id ? { id, ...size } : item));

export const removeWidget = (layout: readonly HomePlacement[], id: string): HomePlacement[] =>
  layout.filter((item) => item.id !== id);

/** Core widgets have their own size, others take half a row */
function addedSize(board: HomeBoard, id: string, form: BentoForm): BentoSize {
  return board.core.find((widget) => widget.id === id)?.[form] ?? { w: 2, h: 0 };
}

export const addWidget = (board: HomeBoard, id: string, form: BentoForm): HomePlacement[] => [
  ...removeWidget(board[form], id),
  { id, ...addedSize(board, id, form) },
];

export function snapshotOf(board: HomeBoard, change: HomeChange): HomeChange {
  return {
    ...(change.wide !== undefined && { wide: board.standard.wide ? null : board.wide }),
    ...(change.phone !== undefined && { phone: board.standard.phone ? null : board.phone }),
    ...(change.own !== undefined && {
      own: board.own.map(({ id, view, params, title }) => ({ id, view, params, title })),
    }),
    ...(change.built !== undefined && { built: board.built }),
    ...(change.pages !== undefined && { pages: board.pages }),
  };
}

/** A reset is computed only by the api */
export function previewOf(board: HomeBoard, change: HomeChange): HomeBoard {
  const own = change.own;
  const built = change.built;
  const pages = change.pages;
  return {
    ...board,
    wide: change.wide ?? board.wide,
    phone: change.phone ?? board.phone,
    standard: {
      wide: change.wide === undefined ? board.standard.wide : change.wide === null,
      phone: change.phone === undefined ? board.standard.phone : change.phone === null,
    },
    own: own ? board.own.filter((widget) => own.some((kept) => kept.id === widget.id)) : board.own,
    built: built ?? board.built,
    pages: pages ?? board.pages,
  };
}

/** Removes it from the catalog and both screens */
export function forgetWidget(board: HomeBoard, id: string): HomeChange {
  return {
    wide: board.standard.wide ? null : removeWidget(board.wide, id),
    phone: board.standard.phone ? null : removeWidget(board.phone, id),
    own: board.own
      .filter((widget) => widget.id !== id)
      .map(({ view, params, title, id: kept }) => ({ id: kept, view, params, title })),
    ...(board.built.some((widget) => widget.id === id) && {
      built: board.built.filter((widget) => widget.id !== id),
    }),
    ...(board.pages.some((widget) => widget.id === id) && {
      pages: board.pages.filter((widget) => widget.id !== id),
    }),
  };
}
