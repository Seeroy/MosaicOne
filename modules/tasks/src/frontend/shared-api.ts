import { z } from "zod";

const SharedListSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  /** whose list it is */
  owner: z.string(),
  /** what the user may do in it: read, or also add, change, tick and delete */
  level: z.enum(["read", "write"]),
  open: z.number(),
});

export const SharedListsSchema = z.object({ lists: z.array(SharedListSchema) });

const SharedTaskSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  notes: z.string(),
  dueOn: z.string().nullable(),
  priority: z.number(),
  done: z.boolean(),
  repeat: z.string().nullable(),
  items: z.array(z.object({ id: z.uuid(), title: z.string(), done: z.boolean() })),
});

export const SharedListOfTasksSchema = SharedListSchema.extend({
  tasks: z.array(SharedTaskSchema),
});

export type SharedList = z.output<typeof SharedListSchema>;
export type SharedTask = z.output<typeof SharedTaskSchema>;

/** a task as an editor of the list gets it back, without the checklist, which the next read brings */
export const SharedEditedSchema = SharedTaskSchema;
export const SharedDeletedSchema = z.object({ deleted: z.boolean() });
