import { z } from "zod";
import { Localized, Word } from "./manifest-fields.ts";

const Column = z.string().regex(/^[a-z_][a-z0-9_]{0,62}$/, "a name of a table or a column");

/** a thing of the module one account may let another see, and which tables lie in it (ADR-0079) */
export const ShareDeclarationSchema = z.object({
  kind: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/, "lowercase letters, digits and underscores"),
  /** one thing of the kind, such as "Task list" */
  title: Localized,
  entity: Word,
  /** the table of the shared thing itself and the column its id is in */
  root: z.object({ table: Column, key: Column }),
  /** what lies in it: each table names its parent and the column that points there */
  members: z
    .array(z.object({ table: Column, parent: Column, via: Column }))
    .max(20)
    .default([]),
  /** a record kind: a writer may change the root row itself, except the columns of `ownerColumns` */
  record: z.boolean().default(false),
  /** columns of the root that stay with the owner under a grant, such as the pin or the archive */
  ownerColumns: z.array(Column).max(20).default([]),
});

export type ShareDeclaration = z.output<typeof ShareDeclarationSchema>;
