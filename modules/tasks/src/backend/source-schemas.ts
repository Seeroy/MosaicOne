import { z } from "zod";
import { Day } from "./schemas.ts";

const Ref = z.object({
  module: z.string().min(1).max(100),
  entity: z.string().regex(/^[a-z][a-z0-9-]*$/),
  id: z.string().min(1).max(200),
});

const Title = z.string().trim().min(1).max(300);

export const CreateForArgs = z.object({
  ref: Ref,
  title: Title,
  notes: z.string().max(10_000).default(""),
  dueOn: Day.nullable().default(null),
  estimateMinutes: z.number().int().min(1).max(1440).nullable().default(null),
  /** the list a new task goes into, made when it does not exist */
  list: z.string().trim().min(1).max(80).optional(),
  /** the name of the caller on the button that leads back to the record */
  label: z.string().trim().min(1).max(40),
});

export const ListForArgs = z.object({ refs: z.array(Ref).max(500).optional() });

export const UpdateForArgs = z.object({
  ref: Ref,
  title: Title.optional(),
  dueOn: Day.nullable().optional(),
  done: z.boolean().optional(),
});

export const RemoveForArgs = z.object({ ref: Ref });
