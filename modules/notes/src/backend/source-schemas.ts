import { z } from "zod";

const Ref = z.object({
  module: z.string().min(1).max(100),
  entity: z.string().regex(/^[a-z][a-z0-9-]*$/),
  id: z.string().min(1).max(200),
});

export const CreateForArgs = z.object({
  ref: Ref,
  title: z.string().trim().min(1).max(200),
  body: z.string().max(50_000).default(""),
  tags: z.array(z.string().trim().min(1).max(30)).max(20).default([]),
  /** the name of the caller on the button that leads back to the record */
  label: z.string().trim().min(1).max(40),
});

export const ListForArgs = z.object({ ref: Ref });

export const RemoveForArgs = z.object({ ref: Ref, id: z.uuid() });
