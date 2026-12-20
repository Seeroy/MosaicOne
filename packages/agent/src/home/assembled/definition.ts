import { z } from "zod";
import {
  AGGREGATES,
  AmountSchema,
  Conditions,
  JoinSchema,
  valuesOf,
  type WidgetValue,
} from "./amount.ts";
import { parseText, PathSchema, SortSchema, TextSchema, validArguments } from "./language.ts";
import { WIDGET_LIMITS } from "./limits.ts";

export const WidgetSourceSchema = z.object({
  /** what the blocks call the answer of this call */
  as: z.string().regex(/^[a-z][a-z0-9_]{0,20}$/),
  /** a read tool, as the tool list names it */
  tool: z.string().min(1).max(100),
  input: z
    .record(z.string(), z.json())
    .refine((input) => JSON.stringify(input).length <= WIDGET_LIMITS.inputChars, {
      message: "The arguments are too long",
    })
    .refine((input) => validArguments(input), {
      message: 'A key starting with $ must be part of a date such as {"$date": "today"}',
    }),
});

export type WidgetSource = z.output<typeof WidgetSourceSchema>;

const Label = z.string().trim().min(1).max(80);
const Unit = z.string().trim().max(12);
export const WidgetBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("number"), label: Label, value: AmountSchema, unit: Unit.optional() }),
  z.object({
    type: z.literal("progress"),
    label: Label,
    value: AmountSchema,
    max: z.union([z.number().positive(), AmountSchema]),
  }),
  z.object({
    type: z.literal("list"),
    label: Label.optional(),
    /** the path of the list in an answer */
    from: PathSchema,
    join: JoinSchema.optional(),
    title: TextSchema,
    meta: TextSchema.optional(),
    note: TextSchema.optional(),
    where: Conditions.optional(),
    sort: SortSchema.optional(),
    limit: z.number().int().min(1).max(WIDGET_LIMITS.listRows).optional(),
    empty: Label.optional(),
  }),
  z.object({
    type: z.literal("chart"),
    kind: z.enum(["bar", "line", "area", "sparkline"]),
    label: Label.optional(),
    from: PathSchema,
    join: JoinSchema.optional(),
    /** the name of a point, a path inside one item */
    name: PathSchema,
    /** the number inside one item; a count needs none */
    field: PathSchema.optional(),
    /** with it the items of one name are folded into one point */
    agg: z.enum(AGGREGATES).optional(),
    where: Conditions.optional(),
    sort: SortSchema.optional(),
    limit: z.number().int().min(1).max(WIDGET_LIMITS.chartPoints).optional(),
    divideBy: z.number().positive().optional(),
    unit: Unit.optional(),
    empty: Label.optional(),
  }),
  z.object({ type: z.literal("text"), text: TextSchema }),
]);

export type WidgetBlock = z.output<typeof WidgetBlockSchema>;

const listPaths = (list: { from: string; join?: { from: string } | undefined }): string[] => [
  list.from,
  ...(list.join ? [list.join.from] : []),
];

/** The numbers a block takes from the answers */
function takenBy(block: WidgetBlock): WidgetValue[] {
  switch (block.type) {
    case "number":
      return valuesOf(block.value);
    case "progress":
      return [...valuesOf(block.value), ...valuesOf(block.max)];
    case "list":
    case "chart":
    case "text":
      return [];
    default:
      return block satisfies never;
  }
}

/** Every path of a block that starts at an answer, so it must begin with the name of a source */
function rootsOf(block: WidgetBlock): string[] {
  switch (block.type) {
    case "number":
    case "progress":
      return takenBy(block).flatMap(listPaths);
    case "list":
    case "chart":
      return listPaths(block);
    case "text":
      return (parseText(block.text) ?? []).flatMap((part) => ("path" in part ? [part.path] : []));
    default:
      return block satisfies never;
  }
}

const filtersNothing = (value: WidgetValue): boolean =>
  value.agg === undefined && (value.where !== undefined || value.join !== undefined);

/** A block that could not be computed whatever the data is */
function incomplete(block: WidgetBlock): boolean {
  switch (block.type) {
    case "number":
    case "progress":
      return takenBy(block).some(filtersNothing);
    case "chart":
      return block.field === undefined && block.agg !== "count";
    case "list":
    case "text":
      return false;
    default:
      return block satisfies never;
  }
}

/** data only, the hub computes the numbers every time (ADR-0049) */
export const AssembledWidgetSchema = z
  .object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/),
    title: z.string().trim().min(1).max(WIDGET_LIMITS.titleChars),
    /** how often an open screen computes it again */
    everyMinutes: z
      .number()
      .int()
      .min(WIDGET_LIMITS.minEveryMinutes)
      .max(WIDGET_LIMITS.maxEveryMinutes),
    sources: z.array(WidgetSourceSchema).min(1).max(WIDGET_LIMITS.sources),
    blocks: z.array(WidgetBlockSchema).min(1).max(WIDGET_LIMITS.blocks),
  })
  .superRefine((widget, context) => {
    const fail = (message: string): void => context.addIssue({ code: "custom", message });
    const names = new Set(widget.sources.map((source) => source.as));
    if (names.size !== widget.sources.length) fail("Two sources have the same name");
    for (const block of widget.blocks) {
      if (rootsOf(block).some((path) => !names.has(path.split(".")[0] ?? "")))
        fail("A path must start with the name of a source");
      if (incomplete(block))
        fail("A chart needs `field` or a count, `where` and `join` of a number need an aggregate");
    }
    if (JSON.stringify(widget).length > WIDGET_LIMITS.definitionChars)
      fail("The widget is too large, make it simpler");
  })
  .meta({ id: "HomeBuiltWidget" });

export type AssembledWidget = z.output<typeof AssembledWidgetSchema>;
