import {
  AssembledWidgetSchema,
  HOME_CORE_WIDGET_IDS,
  HomeChangeSchema,
  HomeLayoutSchema,
  HomeOwnWidgetSchema,
  HomePageSchema,
} from "@mosaic/agent";
import { FormFieldSchema } from "@mosaic/renderer";
import { z } from "zod";

const SizeSchema = z.object({ w: z.number().int(), h: z.number().int() }).meta({ id: "HomeSize" });

const CoreWidgetSchema = z
  .object({
    id: z.enum(HOME_CORE_WIDGET_IDS).meta({ id: "HomeCoreWidgetId" }),
    /** the size it is added with */
    wide: SizeSchema,
    phone: SizeSchema,
  })
  .meta({ id: "HomeCoreWidget" });

const OwnWidgetViewSchema = HomeOwnWidgetSchema.extend({
  /** the module whose view this is; null for a view the core draws, such as the calendar */
  module: z.string().nullable(),
  /** the parameters of the view that a form can edit, filled with what the widget holds */
  fields: z.array(FormFieldSchema),
}).meta({ id: "HomeOwnWidgetView" });

export const HomeBoardSchema = z
  .object({
    /** the widgets of a wide screen, in the order of the grid */
    wide: HomeLayoutSchema,
    /** the widgets of a phone, kept apart from the wide screen */
    phone: HomeLayoutSchema,
    /** true while a layout is the default one and follows the installed modules */
    standard: z.object({ wide: z.boolean(), phone: z.boolean() }),
    /** the owner's own widgets, on a screen or only in the catalog */
    own: z.array(OwnWidgetViewSchema),
    /** the widgets the agent assembled from read tools */
    built: z.array(AssembledWidgetSchema),
    /** HTML artifacts that run as widgets */
    pages: z.array(HomePageSchema),
    /** the widgets the core draws, for the catalog */
    core: z.array(CoreWidgetSchema),
  })
  .meta({ id: "HomeBoard" });

export const PinBodySchema = z
  .object({
    /** a `show_view` call of a chat */
    toolCallId: z.uuid(),
  })
  .meta({ id: "HomePinBody" });

export const PinnedSchema = z
  .object({
    widgetId: z.string(),
    title: z.string(),
    /** it was on both screens already, nothing changed */
    alreadyThere: z.boolean(),
    /** send this to the layout to take the pin back */
    previous: HomeChangeSchema,
    board: HomeBoardSchema,
  })
  .meta({ id: "HomePinned" });

export const HomeEditedSchema = z
  .object({
    /** send this to the layout to take the change back */
    previous: HomeChangeSchema,
    board: HomeBoardSchema,
  })
  .meta({ id: "HomeEdited" });

export const HomeWidgetNodeSchema = z
  .object({ node: z.record(z.string(), z.unknown()) })
  .meta({ id: "HomeWidgetNode" });

export const WidgetProblemSchema = z
  .object({
    /** a code of the error catalog */
    code: z.enum([
      "HOME_WIDGET_SOURCE_UNAVAILABLE",
      "HOME_WIDGET_SOURCE_FAILED",
      "AI_REFUSED_IN_WIDGET",
      "HOME_WIDGET_TOO_SLOW",
      "HOME_WIDGET_DATA_MISMATCH",
      "HOME_WIDGET_DATA_TOO_LARGE",
    ]),
    params: z.record(z.string(), z.string()),
  })
  .meta({ id: "HomeWidgetProblem" });

export const HomeWidgetDataSchema = z
  .object({
    /** the last drawing that worked, null when there is none */
    node: z.record(z.string(), z.unknown()).nullable(),
    /** why the data could not be computed this time */
    problem: WidgetProblemSchema.nullable(),
    computedAt: z.date(),
    /** asking again sooner than this after `computedAt` brings the same result */
    floorSeconds: z.number().int(),
  })
  .meta({ id: "HomeWidgetData" });
