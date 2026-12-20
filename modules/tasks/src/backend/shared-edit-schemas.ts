import { z } from "zod";
import { Day, Id, ItemTitles } from "./schemas.ts";

const Title = z.string().trim().min(1).max(300);

/** what an editor of a shared list may set on a task: nothing about repeating, lists or the plan of the owner */
export const SharedAddBody = z.object({
  title: Title,
  notes: z.string().max(10_000).default(""),
  dueOn: Day.nullable().default(null),
  priority: z.number().int().min(0).max(3).default(0),
  items: ItemTitles.optional(),
});

export const SharedPatchBody = z
  .object({
    title: Title.optional(),
    notes: z.string().max(10_000).optional(),
    dueOn: Day.nullable().optional(),
    priority: z.number().int().min(0).max(3).optional(),
    done: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to change" });

export const SharedTarget = z.object({ list: Id, id: Id });
export const SharedListQuery = z.object({ list: Id });

export type SharedAdd = z.output<typeof SharedAddBody>;
export type SharedPatch = z.output<typeof SharedPatchBody>;
