import type { Pool, PoolClient, QueryResult, QueryResultRow } from "pg";
import { PermissionDenied } from "../permission-denied.ts";
import { boundShare, boundUser } from "../user-binding.ts";
import { SHARE_SETTING, SHARE_WRITE_SETTING, USER_SETTING } from "./settings.ts";

export interface ScopedPool {
  connect(): Promise<PoolClient>;
  end(): Promise<void>;
  // kysely asks for them to cancel a query, the real ones hold the password of the database
  readonly options: object;
}

/** every setting is written on every connection taken, so nothing is left over from whoever had it */
async function take(
  pool: Pool,
  userId: string,
  grantId: string,
  writing = false,
): Promise<PoolClient> {
  const client = await pool.connect();
  try {
    await client.query(
      "SELECT set_config($1, $2, false), set_config($3, $4, false), set_config($5, $6, false)",
      [USER_SETTING, userId, SHARE_SETTING, grantId, SHARE_WRITE_SETTING, writing ? "on" : ""],
    );
  } catch (error: unknown) {
    client.release(true);
    throw error;
  }
  return client;
}

/** every connection a module takes carries the user of the call and opens nothing shared */
export function userScopedPool(pool: Pool): ScopedPool {
  return {
    // read before waiting for a connection: outside a call it is empty and the tables show nothing
    connect: () => take(pool, boundUser() ?? "", ""),
    end: () => pool.end(),
    options: {},
  };
}

/** A handle the module keeps and takes into another call, whose right may differ, is refused */
export function sharedScopedPool(
  pool: Pool,
  slug: string,
  recipientId: string,
  grantId: string,
  /** whether the handle was opened to write; the entry decides what it may, the policies what the grant gives */
  writing: boolean = boundShare()?.write === true,
): ScopedPool {
  const opening = boundShare();
  return {
    async connect() {
      if (!opening || boundShare() !== opening || boundUser() !== recipientId) {
        throw new PermissionDenied(`${slug}: this call may not open shared data`);
      }
      return take(pool, recipientId, grantId, writing && opening.write);
    },
    // the pool is the one of `ctx.db()`, which closes it
    end: async () => {},
    options: {},
  };
}

/** one read of the core in the tables of a module, for a database user the policies hold for too */
export async function queryAsUser<Row extends QueryResultRow>(
  pool: Pool,
  userId: string,
  text: string,
  values: readonly unknown[] = [],
): Promise<QueryResult<Row>> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN READ ONLY");
    await client.query(
      "SELECT set_config($1, $2, true), set_config($3, '', true), set_config($4, '', true)",
      [USER_SETTING, userId, SHARE_SETTING, SHARE_WRITE_SETTING],
    );
    const result = await client.query<Row>(text, [...values]);
    await client.query("COMMIT");
    return result;
  } catch (error: unknown) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
