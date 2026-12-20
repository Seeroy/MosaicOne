import { z } from "zod";
import { FormFieldSchema } from "./form.ts";
import {
  type Action,
  type BadgeNode,
  type ButtonNode,
  type RowNode,
  TONES,
  type UiNode,
} from "./node-types.ts";

const ToneSchema = z.enum(TONES);

export const ActionSchema: z.ZodType<Action> = z.union([
  z.object({ tool: z.string().min(1), input: z.unknown() }),
  z.object({ open: z.string().min(1), params: z.unknown() }),
  z.object({ navigate: z.string().min(1) }),
  z.object({ ask: z.string().min(1) }),
]);

const ButtonSchema: z.ZodType<ButtonNode> = z.object({
  type: z.literal("button"),
  label: z.string().min(1),
  action: ActionSchema,
  variant: z.enum(["primary", "ghost", "danger"]).optional(),
});

const BadgeSchema: z.ZodType<BadgeNode> = z.object({
  type: z.literal("badge"),
  text: z.string(),
  tone: ToneSchema,
});

const RowSchema: z.ZodType<RowNode> = z.object({
  type: z.literal("row"),
  title: z.string(),
  icon: z.string().optional(),
  meta: z.string().optional(),
  note: z.string().optional(),
  to: z.string().optional(),
  tone: ToneSchema.optional(),
  badges: z.array(BadgeSchema).optional(),
  actions: z.array(ButtonSchema).optional(),
});

const ToolActionSchema = z.object({ tool: z.string().min(1), input: z.unknown() });

const Time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** A tree a module's `render` returns; checked here because it crosses from module code into the renderer */
export const UiNodeSchema: z.ZodType<UiNode> = z.lazy(() =>
  z.union([
    z.object({
      type: z.literal("card"),
      title: z.string(),
      sub: z.string().optional(),
      children: z.array(UiNodeSchema).optional(),
      actions: z.array(ButtonSchema).optional(),
      footer: UiNodeSchema.optional(),
    }),
    z.object({
      type: z.literal("section"),
      title: z.string(),
      children: z.array(UiNodeSchema).optional(),
    }),
    z.object({
      type: z.literal("stat"),
      label: z.string(),
      value: z.string(),
      trend: z.object({ text: z.string(), tone: ToneSchema }).optional(),
      spark: z.array(z.number()).optional(),
    }),
    z.object({ type: z.literal("list"), items: z.array(RowSchema) }),
    RowSchema,
    z.object({
      type: z.literal("table"),
      columns: z.array(z.string()),
      rows: z.array(z.array(z.string())),
    }),
    z.object({
      type: z.literal("kv"),
      items: z.array(z.object({ label: z.string(), value: z.string() })),
    }),
    z.object({
      type: z.literal("chart"),
      kind: z.enum(["bar", "line", "area", "sparkline"]),
      values: z.array(z.number()),
      label: z.string().optional(),
      labels: z.array(z.string()).optional(),
      unit: z.string().max(12).optional(),
    }),
    z.object({
      type: z.literal("meter"),
      value: z.number(),
      max: z.number(),
      label: z.string().optional(),
    }),
    BadgeSchema,
    z.object({ type: z.literal("text"), text: z.string() }),
    ButtonSchema,
    z.object({ type: z.literal("link"), label: z.string(), to: z.string() }),
    z.object({
      type: z.literal("empty"),
      title: z.string(),
      text: z.string().optional(),
      icon: z.string().optional(),
    }),
    z.object({ type: z.literal("divider") }),
    z.object({
      type: z.literal("form"),
      title: z.string().optional(),
      fields: z.array(FormFieldSchema).max(40),
      submit: z.object({ label: z.string().min(1), action: ToolActionSchema }),
    }),
    z.object({
      type: z.literal("page"),
      title: z.string(),
      sub: z.string().optional(),
      actions: z.array(ButtonSchema).optional(),
      children: z.array(UiNodeSchema).optional(),
    }),
    z.object({
      type: z.literal("tabs"),
      tabs: z
        .array(
          z.object({
            id: z.string().min(1),
            label: z.string().min(1),
            icon: z.string().optional(),
            count: z.number().int().optional(),
            children: z.array(UiNodeSchema),
          }),
        )
        .min(1)
        .max(8),
      active: z.string().optional(),
    }),
    z.object({
      type: z.literal("board"),
      columns: z
        .array(
          z.object({
            id: z.string().min(1),
            title: z.string(),
            tone: ToneSchema.optional(),
            items: z.array(RowSchema),
          }),
        )
        .max(8),
    }),
    z.object({
      type: z.literal("calendar"),
      month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
      items: z.array(
        z.object({
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          title: z.string(),
          tone: ToneSchema.optional(),
          to: z.string().optional(),
        }),
      ),
    }),
    z.object({ type: z.literal("split"), main: UiNodeSchema, side: UiNodeSchema }),
    z.object({
      type: z.literal("timeline"),
      items: z.array(
        z.object({
          start: Time,
          end: Time.optional(),
          title: z.string(),
          status: z.enum(["open", "overdue", "done"]).optional(),
          action: ActionSchema.optional(),
        }),
      ),
      now: Time.optional(),
    }),
  ]),
);
