import type { Kysely } from "kysely";
import type { z } from "zod";
import type { OwnerContext } from "./common.ts";

export interface Localized {
  ru: string;
  en: string;
}

export type EntityRunContext = OwnerContext;

/** What a look at the records found before saving: the card shows it next to the buttons */
export interface DraftEvaluation {
  /** id of an existing record this draft looks like */
  duplicateOf?: string | undefined;
  /** a short note for the owner, in their language */
  note?: string | undefined;
}

export interface EntityCommitResult {
  id: string;
  /** the record existed and was changed, not made */
  updated?: boolean | undefined;
}

/** `commit` is the only write, so a draft that is never confirmed changes nothing */
export interface EntityDefinition<Schema extends z.ZodType = z.ZodType, Database = unknown> {
  /** camelCase, unique inside the module */
  name: string;
  title: Localized;
  schema: Schema;
  /** a view that draws the draft card; the core draws a plain one when it is absent */
  card?: string | undefined;
  /** published after `commit`, so other modules hear of the change only as events */
  events?: { created?: string; updated?: string } | undefined;
  /** the write tool a saved draft counts as for `ctx.asks`, a commit that only updated a record asks nothing */
  recordedAs?: string | undefined;
  evaluate?(ctx: EntityRunContext, payload: z.output<Schema>): Promise<DraftEvaluation>;
  /** `tx` is a transaction of the module's own schema; the event goes out only if it commits */
  commit(
    ctx: EntityRunContext,
    payload: z.output<Schema>,
    tx: Kysely<Database>,
  ): Promise<EntityCommitResult>;
}

const NAME = /^[a-z][A-Za-z0-9]*$/;
const EVENT = /^[a-z]+(\.[a-z_]+)+$/;

export function defineEntity<Schema extends z.ZodType, Database = unknown>(
  definition: EntityDefinition<Schema, Database>,
): EntityDefinition<Schema, Database> {
  if (!NAME.test(definition.name)) {
    throw new Error(`Entity name ${definition.name} must be camelCase, like "reminder"`);
  }
  for (const type of Object.values(definition.events ?? {})) {
    if (!EVENT.test(type)) {
      throw new Error(`Entity ${definition.name}: event ${type} must look like "module.action"`);
    }
  }
  return definition;
}
