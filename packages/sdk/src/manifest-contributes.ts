import { z } from "zod";
import { Localized, Word } from "./manifest-fields.ts";

/** closed lists, so a new slot does not compile until it is added here */
export const SLOTS = [
  "today.sidebar",
  "home.widgets",
  "home.hero",
  "home.side",
  "home.metrics",
  "settings.section",
  "onboarding.import",
  "calendar.event.panel",
  "chat.composer",
  "chat.message.actions",
  "sidebar.footer",
  "header.status",
] as const;
export type SlotName = (typeof SLOTS)[number];
export const SlotSchema = z.enum(SLOTS);

// what fills a screen or a slot: a component of the bundle, or a view of the module drawn as UI schema
const Filling = {
  component: z.string().min(1).optional(),
  view: z.string().min(1).optional(),
};

/** Phosphor names the tile of a module and its sub-sections may wear; the web draws each one, so the list is closed */
export const MODULE_ICONS = [
  "archive",
  "bank",
  "barbell",
  "bed",
  "bell",
  "bookmark-simple",
  "books",
  "brain",
  "briefcase",
  "calendar",
  "car",
  "chalkboard-teacher",
  "chart-bar",
  "chart-line",
  "chart-pie",
  "check",
  "check-circle",
  "clock",
  "credit-card",
  "currency-circle-dollar",
  "device-mobile",
  "download-simple",
  "file",
  "flag",
  "folder",
  "fork-knife",
  "garage",
  "gas-pump",
  "gauge",
  "gear",
  "graduation-cap",
  "heart",
  "heartbeat",
  "hourglass",
  "house",
  "kanban",
  "lightbulb",
  "list-checks",
  "map-pin",
  "moon",
  "note",
  "notebook",
  "person-simple-run",
  "piggy-bank",
  "plug",
  "pulse",
  "push-pin",
  "receipt",
  "repeat",
  "scales",
  "star",
  "sun",
  "tag",
  "target",
  "ticket",
  "timer",
  "tire",
  "tray",
  "trophy",
  "user-circle",
  "users",
  "wallet",
  "wrench",
] as const;
export type ModuleIcon = (typeof MODULE_ICONS)[number];

const NavSchema = z.object({
  group: z.enum(["modules", "core"]),
  order: z.number().int(),
  /** the name of the sub-section; needed with `icon` once the module has several of them */
  title: Localized.optional(),
  icon: z.enum(MODULE_ICONS).optional(),
  /** a section of `ctx.counter` whose number stands beside the sub-section */
  counter: Word.optional(),
});

const SCREEN_PATH = /^(\/|(\/(:[a-z][A-Za-z0-9]*|[a-z0-9][a-z0-9-]*))+)$/;

export const ScreenSchema = z.object({
  path: z.string().regex(SCREEN_PATH, "a path like /, /history or /items/:itemId"),
  ...Filling,
  nav: NavSchema.optional(),
});

export const SlotContributionSchema = z.object({
  slot: SlotSchema,
  ...Filling,
  order: z.number().int().default(100),
});

// the one step a module adds to the tour of the hub, shown only while the module is on
export const TourStepSchema = z.object({
  title: z.object({ ru: z.string().min(1).max(60), en: z.string().min(1).max(60) }),
  text: z.object({ ru: z.string().min(1).max(320), en: z.string().min(1).max(320) }),
  /** the declared screen the step opens, without `:param` */
  path: z.string().regex(SCREEN_PATH, "the path of a screen, such as /").default("/"),
  /** lights the element marked `data-tour="<slug>.<target>"`; the tile of the module without it */
  target: Word.optional(),
});

// the screen that shows one thing of the module, so that a reference to it can be followed
export const EntityLinkSchema = z.object({
  entity: Word,
  /** a declared screen with exactly one `:param`, which takes the id */
  path: z.string().regex(SCREEN_PATH, "the path of a screen, such as /:id"),
});
