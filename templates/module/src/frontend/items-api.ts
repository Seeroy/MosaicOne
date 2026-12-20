import { z } from "zod";

const ItemSchema = z.object({ id: z.uuid(), title: z.string() });

export const ItemListSchema = z.object({ items: z.array(ItemSchema) });
export const OkSchema = z.looseObject({});

export type Item = z.output<typeof ItemSchema>;
