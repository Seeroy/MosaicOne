import type { EntityDefinition, EntityRunContext } from "@mosaic/sdk";
import type { Kysely } from "kysely";
import type { z } from "zod";

/** An entity with its table types erased: the registry holds them all, and a payload is checked on every use */
export interface StoredEntity {
  name: string;
  title: EntityDefinition["title"];
  card?: string | undefined;
  recordedAs?: string | undefined;
  events?: EntityDefinition["events"];
  schema: z.ZodType;
  evaluate?(
    ctx: EntityRunContext,
    payload: unknown,
  ): Promise<{ duplicateOf?: string | undefined; note?: string | undefined }>;
  commit(
    ctx: EntityRunContext,
    payload: unknown,
    tx: Kysely<unknown>,
  ): Promise<{ id: string; updated?: boolean | undefined }>;
}

export function storeEntity<Schema extends z.ZodType, Database>(
  entity: EntityDefinition<Schema, Database>,
): StoredEntity {
  const evaluate = entity.evaluate;
  return {
    name: entity.name,
    title: entity.title,
    card: entity.card,
    events: entity.events,
    recordedAs: entity.recordedAs,
    schema: entity.schema,
    ...(evaluate && {
      evaluate: (ctx: EntityRunContext, payload: unknown) =>
        evaluate.call(entity, ctx, entity.schema.parse(payload)),
    }),
    // the transaction is typed by the module's own schema and cannot be narrowed without an assertion
    commit: (ctx, payload, tx) =>
      // oxlint-disable-next-line typescript/consistent-type-assertions
      entity.commit(ctx, entity.schema.parse(payload), tx as Kysely<Database>),
  };
}
