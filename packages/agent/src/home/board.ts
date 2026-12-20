import { z } from "zod";
import { type AssembledWidget, AssembledWidgetSchema } from "./assembled/definition.ts";
import { canonical } from "../canonical.ts";
import {
  HOME_ADDED_SIZES,
  HOME_COLUMNS,
  HOME_CORE_SIZES,
  HOME_CORE_WIDGET_IDS,
  HOME_FORMS,
  type HomeForm,
} from "./catalog.ts";
import { type HomePage, HomePageSchema } from "./pages/definition.ts";
import { PAGE_LIMITS } from "./pages/limits.ts";

export const MAX_HOME_PLACEMENTS = 60;
const MAX_OWN_WIDGETS = 40;
const MAX_BUILT_WIDGETS = 20;
const MAX_PARAMS_CHARS = 4000;
export const MAX_WIDGET_TITLE = 80;
const MAX_HEIGHT = 4;

const OwnIdSchema = z.string().regex(/^own\.[0-9a-f-]{36}$/);

// a widget of a module is `<module>:<component or view>` of a slot, one of the owner's own is `own.<uuid>`
const WidgetIdSchema = z.union([
  z.enum(HOME_CORE_WIDGET_IDS),
  z.string().regex(/^[a-z][a-z0-9-]{1,30}:[A-Za-z][A-Za-z0-9._-]{0,80}$/),
  OwnIdSchema,
]);

export const HomePlacementSchema = z
  .object({
    id: WidgetIdSchema,
    /** columns it takes: of four on a wide screen, of two on a phone */
    w: z.number().int().min(1).max(HOME_COLUMNS.wide),
    /** height in row units; zero is as tall as the content */
    h: z.number().int().min(0).max(MAX_HEIGHT),
  })
  .meta({ id: "HomePlacement" });

export type HomePlacement = z.output<typeof HomePlacementSchema>;

const once = (items: ReadonlyArray<{ id: string }>): boolean =>
  new Set(items.map((item) => item.id)).size === items.length;

export const HomeLayoutSchema = z
  .array(HomePlacementSchema)
  .max(MAX_HOME_PLACEMENTS)
  .refine(once, { message: "A widget twice" });

const HomeViewIdSchema = z.string().regex(/^[a-z][a-z0-9-]{0,30}\.[A-Za-z0-9._-]{1,80}$/);

export const HomeViewParamsSchema = z
  .record(z.string(), z.json())
  .refine((params) => JSON.stringify(params).length <= MAX_PARAMS_CHARS, {
    message: "Parameters are too long",
  });

/** only which view and its params are stored, never the data */
export const HomeOwnWidgetSchema = z
  .object({
    id: OwnIdSchema,
    /** `<module>.<name>`, as `show_view` takes it */
    view: HomeViewIdSchema,
    params: HomeViewParamsSchema,
    title: z.string().min(1).max(MAX_WIDGET_TITLE),
  })
  .meta({ id: "HomeOwnWidget" });

export type HomeOwnWidget = z.output<typeof HomeOwnWidgetSchema>;

const OwnListSchema = z
  .array(HomeOwnWidgetSchema)
  .max(MAX_OWN_WIDGETS)
  .refine(once, { message: "A widget twice" });

const BuiltListSchema = z
  .array(AssembledWidgetSchema)
  .max(MAX_BUILT_WIDGETS)
  .refine(once, { message: "A widget twice" });

const PageListSchema = z
  .array(HomePageSchema)
  .max(PAGE_LIMITS.widgets)
  .refine(once, { message: "A widget twice" })
  .refine((pages) => new Set(pages.map((page) => page.artifactId)).size === pages.length, {
    message: "A page is one widget",
  });

/** an omitted part stays, a null layout resets to default */
export const HomeChangeSchema = z
  .object({
    wide: HomeLayoutSchema.nullable().optional(),
    phone: HomeLayoutSchema.nullable().optional(),
    own: OwnListSchema.optional(),
    built: BuiltListSchema.optional(),
    pages: PageListSchema.optional(),
  })
  .meta({ id: "HomeChange" });

export type HomeChange = z.output<typeof HomeChangeSchema>;

// a type, not an interface: it goes into a JSON column as it is
export type HomeState = {
  /** null: the default layout, which follows the installed modules */
  wide: HomePlacement[] | null;
  phone: HomePlacement[] | null;
  /** the owner's own widgets, on a screen or only in the catalog */
  own: HomeOwnWidget[];
  /** the widgets the agent assembled from read tools (ADR-0049) */
  built: AssembledWidget[];
  /** HTML artifacts that run as widgets (ADR-0055) */
  pages: HomePage[];
};

const EMPTY_HOME: HomeState = { wide: null, phone: null, own: [], built: [], pages: [] };

const fit = (form: HomeForm, layout: readonly HomePlacement[]): HomePlacement[] =>
  layout.map((item) => ({ ...item, w: Math.min(item.w, HOME_COLUMNS[form]) }));

export const placedAs = (form: HomeForm, id: string): HomePlacement => {
  const core = HOME_CORE_WIDGET_IDS.find((candidate) => candidate === id);
  return { id, ...(core ? HOME_CORE_SIZES[core][form] : HOME_ADDED_SIZES[form]) };
};

// the hero shares the first row with the budget and with what modules put beside it
const heroWidth = (side: number): number => (side === 0 ? 3 : side === 1 ? 2 : 4);

const top = (form: HomeForm, side: readonly string[]): HomePlacement[] => {
  const hero = placedAs(form, "hero");
  return [
    form === "wide" ? { ...hero, w: heroWidth(side.length) } : hero,
    ...side.map((id) => (form === "wide" ? { id, w: 1, h: 0 } : placedAs(form, id))),
    ...["budget", "drafts", "ribbon"].map((id) => placedAs(form, id)),
  ];
};

export function defaultLayout(form: HomeForm, side: readonly string[]): HomePlacement[] {
  const above = top(form, side);
  const taken = new Set(above.map((item) => item.id));
  return [
    ...above,
    ...HOME_CORE_WIDGET_IDS.filter((id) => !taken.has(id)).map((id) => placedAs(form, id)),
  ];
}

// before ADR-0045 the owner only chose the widgets under the hero, the top of the screen was fixed
const LegacySchema = z.object({ widgets: z.array(z.string()) });

function fromLegacy(
  form: HomeForm,
  widgets: readonly string[],
  side: readonly string[],
): HomePlacement[] {
  const above = top(form, side);
  const seen = new Set(above.map((item) => item.id));
  const below = widgets.flatMap((id) => {
    if (seen.has(id) || !WidgetIdSchema.safeParse(id).success) return [];
    seen.add(id);
    return [placedAs(form, id)];
  });
  return [...above, ...below].slice(0, MAX_HOME_PLACEMENTS);
}

const StoredSchema = z.object({
  version: z.literal(2),
  wide: z.array(z.unknown()).nullable().catch(null),
  phone: z.array(z.unknown()).nullable().catch(null),
  own: z.array(z.unknown()).catch([]),
  built: z.array(z.unknown()).catch([]),
  pages: z.array(z.unknown()).catch([]),
});

// one broken entry must not throw away the rest of what the owner arranged
const valid = <T extends { id: string }>(schema: z.ZodType<T>, items: readonly unknown[]): T[] => {
  const seen = new Set<string>();
  return items.flatMap((item) => {
    const parsed = schema.safeParse(item);
    if (!parsed.success || seen.has(parsed.data.id)) return [];
    seen.add(parsed.data.id);
    return [parsed.data];
  });
};

/** What the database holds as the state of the main screen, a layout saved by an older version included */
export function readHome(stored: unknown, side: readonly string[]): HomeState {
  const current = StoredSchema.safeParse(stored);
  if (current.success) {
    const { wide, phone, own, built, pages } = current.data;
    return {
      wide: wide && valid(HomePlacementSchema, wide),
      phone: phone && valid(HomePlacementSchema, phone),
      own: valid(HomeOwnWidgetSchema, own),
      built: valid(AssembledWidgetSchema, built),
      pages: valid(HomePageSchema, pages),
    };
  }
  const legacy = LegacySchema.safeParse(stored);
  if (!legacy.success) return EMPTY_HOME;
  return {
    wide: fromLegacy("wide", legacy.data.widgets, side),
    phone: fromLegacy("phone", legacy.data.widgets, side),
    own: [],
    built: [],
    pages: [],
  };
}

export const storedHome = (state: HomeState): { version: 2 } & HomeState => ({
  version: 2,
  ...state,
});

export const layoutOf = (
  state: HomeState,
  form: HomeForm,
  side: readonly string[],
): HomePlacement[] => state[form] ?? defaultLayout(form, side);

export function changeHome(state: HomeState, change: HomeChange): HomeState {
  const next = (form: HomeForm): HomePlacement[] | null => {
    const asked = change[form];
    return asked === undefined ? state[form] : asked && fit(form, asked);
  };
  return {
    wide: next("wide"),
    phone: next("phone"),
    own: change.own ?? state.own,
    built: change.built ?? state.built,
    pages: change.pages ?? state.pages,
  };
}

/** Puts a widget at the end of every screen that lacks it; null when a screen has no room */
function place(
  state: HomeState,
  id: string,
  side: readonly string[],
): { state: HomeState; added: HomeForm[] } | null {
  const added = HOME_FORMS.filter(
    (form) => !layoutOf(state, form, side).some((item) => item.id === id),
  );
  if (added.some((form) => layoutOf(state, form, side).length >= MAX_HOME_PLACEMENTS)) return null;
  const put = (form: HomeForm): HomePlacement[] | null =>
    added.includes(form) ? [...layoutOf(state, form, side), placedAs(form, id)] : state[form];
  return { state: { ...state, wide: put("wide"), phone: put("phone") }, added };
}

export interface Pinned {
  state: HomeState;
  widget: HomeOwnWidget;
  /** the widget itself is new, not one the owner already had */
  created: boolean;
  /** the screens it was put on now */
  added: HomeForm[];
}

/** same view with same params is one widget, null when there is no room */
export function pinView(
  state: HomeState,
  wanted: HomeOwnWidget,
  side: readonly string[],
): Pinned | null {
  const known = state.own.find(
    (item) => item.view === wanted.view && canonical(item.params) === canonical(wanted.params),
  );
  const widget = known ?? wanted;
  if (!known && state.own.length >= MAX_OWN_WIDGETS) return null;
  const placed = place(state, widget.id, side);
  if (!placed) return null;
  return {
    state: { ...placed.state, own: known ? state.own : [...state.own, widget] },
    widget,
    created: !known,
    added: placed.added,
  };
}

/** Keeps a new assembled widget and puts it on both screens; null when there is no room for another */
export function addBuilt(
  state: HomeState,
  widget: AssembledWidget,
  side: readonly string[],
): { state: HomeState; added: HomeForm[] } | null {
  if (state.built.length >= MAX_BUILT_WIDGETS) return null;
  const placed = place(state, widget.id, side);
  return placed && { ...placed, state: { ...placed.state, built: [...state.built, widget] } };
}

/** Replaces the definition of an assembled widget; its places on the screens stay */
export const replaceBuilt = (state: HomeState, widget: AssembledWidget): HomeState => ({
  ...state,
  built: state.built.map((item) => (item.id === widget.id ? widget : item)),
});

/** Keeps a page as a widget on both screens, the one it already is or a new one; null when there is no room */
export function putPage(
  state: HomeState,
  page: HomePage,
  side: readonly string[],
): { state: HomeState; added: HomeForm[] } | null {
  const known = state.pages.some((item) => item.id === page.id);
  const twice = state.pages.some(
    (item) => item.artifactId === page.artifactId && item.id !== page.id,
  );
  if (twice || (!known && state.pages.length >= PAGE_LIMITS.widgets)) return null;
  const placed = place(state, page.id, side);
  if (!placed) return null;
  const pages = known
    ? state.pages.map((item) => (item.id === page.id ? page : item))
    : [...state.pages, page];
  return { ...placed, state: { ...placed.state, pages } };
}

/** Takes back one pin and nothing else: what the owner changed since stays */
export function unpinView(
  state: HomeState,
  pin: { widgetId: string; created: boolean; added: readonly HomeForm[] },
  side: readonly string[],
): HomeState {
  const take = (form: HomeForm): HomePlacement[] | null => {
    const layout = state[form];
    if (layout === null || !(pin.created || pin.added.includes(form))) return layout;
    const rest = layout.filter((item) => item.id !== pin.widgetId);
    return canonical(rest) === canonical(defaultLayout(form, side)) ? null : rest;
  };
  const forget = <T extends { id: string }>(widgets: T[]): T[] =>
    pin.created ? widgets.filter((item) => item.id !== pin.widgetId) : widgets;
  return {
    wide: take("wide"),
    phone: take("phone"),
    own: forget(state.own),
    built: forget(state.built),
    pages: forget(state.pages),
  };
}
