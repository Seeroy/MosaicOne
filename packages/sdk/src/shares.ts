import type { Kysely } from "kysely";
import type { JsonObject } from "./common.ts";

// what others let the user of a call see (ADR-0079); `userId` stays the user's own throughout

export type ShareLevel = "read" | "write";

export interface ReceivedShare {
  /** the id of the shared thing, the key of its root table */
  id: string;
  ownerName: string;
  level: ShareLevel;
}

export interface OpenedShare {
  /** whose rows these are, as the core says; never taken from input */
  ownerId: string;
  ownerName: string;
  level: ShareLevel;
  /** like `ctx.db()`, with this one shared thing visible beside the user's own rows: filter by `ownerId` */
  db<Database>(): Kysely<Database>;
  /** a write the user made into what the owner shared: one line in the audit log of each side, ids only */
  log(action: string, details?: Readonly<Record<string, string | number | boolean>>): Promise<void>;
  /** an event of the module in the name of the owner, ids only; needs a writing grant and the type in `events.publishes` */
  emit(type: string, payload: JsonObject): Promise<void>;
}

export interface ShareTitle {
  id: string;
  title: string;
}

export interface ShareDefinition {
  /** a kind of `shares` in the manifest */
  kind: string;
  /** the names of things of `userId`, their owner, for offers and the access screens; ids that are gone are left out */
  describe(request: { userId: string; ids: readonly string[] }): Promise<readonly ShareTitle[]>;
}

export interface ModuleShares {
  /** every kind of the manifest needs one */
  register(definition: ShareDefinition): void;
  /** what others let this user see; empty wherever the entry may open nothing, such as an export */
  received(userId: string, kind: string): Promise<readonly ReceivedShare[]>;
  /**
   * null when there is no such grant, or the entry may open nothing; asking to write where the user may only
   * read is refused with `SHARE_READ_ONLY`
   */
  open(userId: string, kind: string, id: string, level?: ShareLevel): Promise<OpenedShare | null>;
  /** the user deleted a thing they shared: every grant on it ends and the people it was given to are told */
  end(userId: string, kind: string, id: string): Promise<void>;
}
