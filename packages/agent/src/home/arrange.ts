import {
  defaultLayout,
  type HomeOwnWidget,
  type HomePlacement,
  type HomeState,
  layoutOf,
  MAX_HOME_PLACEMENTS,
  placedAs,
} from "./board.ts";
import type { AssembledWidget } from "./assembled/definition.ts";
import { canonical } from "../canonical.ts";
import { HOME_COLUMNS, HOME_FORMS, type HomeForm } from "./catalog.ts";
import type { HomePage } from "./pages/definition.ts";

/** Where a widget stood on one screen: `item` null when it was not there */
export interface PlaceOnScreen {
  form: HomeForm;
  item: HomePlacement | null;
  index: number;
}

const placeOn = (
  state: HomeState,
  form: HomeForm,
  id: string,
  side: readonly string[],
): PlaceOnScreen => {
  const layout = layoutOf(state, form, side);
  const index = layout.findIndex((item) => item.id === id);
  return { form, item: layout[index] ?? null, index: Math.max(index, 0) };
};

// a layout equal to the default one is not stored, so that it keeps following the installed modules
const kept = (
  form: HomeForm,
  layout: HomePlacement[],
  side: readonly string[],
): HomePlacement[] | null =>
  canonical(layout) === canonical(defaultLayout(form, side)) ? null : layout;

/** Puts one widget back where it stood on the screens, or takes it off where it did not stand; the rest stays */
export function putBack(
  state: HomeState,
  id: string,
  places: readonly PlaceOnScreen[],
  side: readonly string[],
): HomeState {
  return places.reduce<HomeState>((current, { form, item, index }) => {
    const rest = layoutOf(current, form, side).filter((candidate) => candidate.id !== id);
    if (item) rest.splice(Math.min(index, rest.length), 0, item);
    return { ...current, [form]: kept(form, rest, side) };
  }, state);
}

export type Spot = { to: "start" | "end" } | { before: string } | { after: string };

export interface Arrangement {
  widgetId: string;
  forms: readonly HomeForm[];
  /** left out: a widget stays where it is, a new one goes to the end */
  spot?: Spot | undefined;
  width?: number | undefined;
  height?: number | undefined;
}

export type Arranged =
  | { kind: "arranged"; state: HomeState; previous: PlaceOnScreen[] }
  /** the widget to stand beside is not on that screen */
  | { kind: "noNeighbour"; form: HomeForm; id: string }
  | { kind: "full"; form: HomeForm };

function indexFor(rest: readonly HomePlacement[], spot: Spot): number | string {
  if ("to" in spot) return spot.to === "start" ? 0 : rest.length;
  const neighbour = "before" in spot ? spot.before : spot.after;
  const found = rest.findIndex((item) => item.id === neighbour);
  if (found < 0) return neighbour;
  return "before" in spot ? found : found + 1;
}

/** Moves and resizes one widget on the given screens, putting it there first when it is missing */
export function arrange(state: HomeState, wanted: Arrangement, side: readonly string[]): Arranged {
  const { widgetId, forms, spot, width, height } = wanted;
  const previous: PlaceOnScreen[] = [];
  let next = state;
  for (const form of forms) {
    const was = placeOn(next, form, widgetId, side);
    const layout = layoutOf(next, form, side);
    if (!was.item && layout.length >= MAX_HOME_PLACEMENTS) return { kind: "full", form };
    const rest = layout.filter((item) => item.id !== widgetId);
    const index = spot ? indexFor(rest, spot) : was.item ? was.index : rest.length;
    if (typeof index === "string") return { kind: "noNeighbour", form, id: index };
    const base = was.item ?? placedAs(form, widgetId);
    rest.splice(index, 0, {
      id: widgetId,
      w: Math.min(width ?? base.w, HOME_COLUMNS[form]),
      h: height ?? base.h,
    });
    previous.push(was);
    next = { ...next, [form]: kept(form, rest, side) };
  }
  return { kind: "arranged", state: next, previous };
}

/** Takes a widget off the given screens; it stays in the catalog */
export function takeOff(
  state: HomeState,
  widgetId: string,
  forms: readonly HomeForm[],
  side: readonly string[],
): { state: HomeState; previous: PlaceOnScreen[] } {
  const previous = forms
    .map((form) => placeOn(state, form, widgetId, side))
    .filter((place) => place.item !== null);
  const without = previous.map((place) => ({ ...place, item: null }));
  return { state: putBack(state, widgetId, without, side), previous };
}

/** The definition of one of the owner's own widgets, whatever kind it is */
export type OwnDefinition =
  | { kind: "pinned"; widget: HomeOwnWidget }
  | { kind: "assembled"; widget: AssembledWidget }
  | { kind: "page"; widget: HomePage };

export function definitionOf(state: HomeState, id: string): OwnDefinition | null {
  const pinned = state.own.find((item) => item.id === id);
  if (pinned) return { kind: "pinned", widget: pinned };
  const built = state.built.find((item) => item.id === id);
  if (built) return { kind: "assembled", widget: built };
  const page = state.pages.find((item) => item.id === id);
  return page ? { kind: "page", widget: page } : null;
}

/** Deletes an own widget for good: its definition and its places on both screens */
export function forgetWidget(state: HomeState, id: string, side: readonly string[]): HomeState {
  const { state: off } = takeOff(state, id, HOME_FORMS, side);
  const without = <T extends { id: string }>(widgets: T[]): T[] =>
    widgets.filter((item) => item.id !== id);
  return { ...off, own: without(off.own), built: without(off.built), pages: without(off.pages) };
}
