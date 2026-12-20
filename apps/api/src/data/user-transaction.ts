import { USER_SETTING } from "@mosaic/module-runtime";
import type { Pool, PoolClient } from "pg";

/** One transaction on a pool client that carries the account, so the policies of module tables hold for it */
export async function inUserTransaction<T>(
  pool: Pool,
  userId: string,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config($1, $2, true)", [USER_SETTING, userId]);
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error: unknown) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
