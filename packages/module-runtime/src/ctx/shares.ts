import type { ModuleShares } from "@mosaic/sdk";
import { Kysely, PostgresDialect } from "kysely";
import type { Pool } from "pg";
import { z } from "zod";
import { sharedScopedPool } from "../rls/scoped-pool.ts";
import type { CtxEnv } from "./env.ts";
import { once } from "./registrations.ts";

const Level = z.enum(["read", "write"]);

const Received = z.array(z.object({ id: z.string(), ownerName: z.string(), level: Level }));

const Opened = z
  .object({ grantId: z.uuid(), ownerId: z.uuid(), ownerName: z.string(), level: Level })
  .nullable();

export function ctxShares({ options, grants, call, registered }: CtxEnv, pool: Pool): ModuleShares {
  return {
    register(definition) {
      if (!grants.shares.some((share) => share.kind === definition.kind)) {
        throw new Error(`${options.slug} registers shares of ${definition.kind}, add it to shares`);
      }
      once(registered.shares, "Share kind", definition.kind, definition);
    },
    async received(userId, kind) {
      return Received.parse(await call("shares.received", { userId, kind }));
    },
    async end(userId, kind, id) {
      await call("shares.end", { userId, kind, id });
    },
    async open(userId, kind, id, level = "read") {
      const found = Opened.parse(await call("shares.open", { userId, kind, id, level }));
      if (!found) return null;
      const kysely = new Kysely<unknown>({
        dialect: new PostgresDialect({
          pool: sharedScopedPool(pool, options.slug, userId, found.grantId, level === "write"),
        }),
      });
      return {
        ownerId: found.ownerId,
        ownerName: found.ownerName,
        level: found.level,
        async log(action, details) {
          await call("shares.log", { userId, grantId: found.grantId, action, details });
        },
        async emit(type, payload) {
          await call("shares.emit", { userId, grantId: found.grantId, type, payload });
        },
        db<Database>(): Kysely<Database> {
          // as with `ctx.db()`: the module names its own table types
          // oxlint-disable-next-line typescript/consistent-type-assertions
          return kysely as Kysely<Database>;
        },
      };
    },
  };
}
