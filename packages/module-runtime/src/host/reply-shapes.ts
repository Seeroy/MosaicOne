import { z } from "zod";
import { NotifyActionSchema } from "../gateway/notify.ts";

export const BriefShape = z.array(
  z.object({
    title: z.string(),
    lines: z.array(z.string()),
    actions: z.array(NotifyActionSchema).max(4).optional(),
  }),
);

const Ref = z.object({ type: z.string(), id: z.string() });

const ItemActions = z
  .array(
    z.object({
      label: z.string(),
      tool: z.string(),
      input: z.record(z.string(), z.json()).optional(),
    }),
  )
  .max(3);

export const LayerItemsShape = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    start: z.string(),
    end: z.string(),
    allDay: z.boolean(),
    done: z.boolean().optional(),
    actions: ItemActions.optional(),
    movable: z.boolean().optional(),
    ref: Ref.optional(),
  }),
);

export const SearchHitsShape = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    snippet: z.string().optional(),
    path: z.string().optional(),
    ref: Ref.optional(),
  }),
);

export const LinkableRecordsShape = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    subtitle: z.string().optional(),
    muted: z.boolean().optional(),
  }),
);

export const KnowledgeShape = z.object({
  records: z.array(
    z.object({ id: z.string(), title: z.string(), text: z.string(), path: z.string().optional() }),
  ),
  total: z.number().int().nonnegative(),
});

export const HttpReplyShape = z.nullable(
  z.object({
    status: z.number().int(),
    body: z.unknown(),
    audit: z
      .object({
        action: z.string().regex(/^[a-z][a-z0-9_.]{0,60}$/),
        resourceId: z.string().min(1).max(100),
        resourceName: z.string().max(200).optional(),
      })
      .optional(),
  }),
);

export const SummaryShape = z.string().nullable();

export const PreviewShape = z.nullable(
  z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("summary"), text: z.string() }),
    z.object({
      kind: z.literal("properties"),
      rows: z.array(z.object({ label: z.string(), value: z.string() })),
    }),
  ]),
);
