import { type Control, holdControl, redisClient } from "./control.ts";
import { execIn, type Service } from "./docker.ts";
import {
  type Cluster,
  databaseExists,
  databaseNames,
  dropDatabase,
  quoted,
  randomName,
  roleNames,
  startCluster,
  withSql,
} from "./postgres.ts";
import { postgresService, REDIS_FLAGS, redisPort, redisService, SLOTS } from "./services.ts";

export interface DatabaseTemplate {
  /** names the contents: a new name is built from scratch */
  name: string;
  build(url: string): Promise<void>;
}

export interface TestStack {
  /** a Redis server of its own, empty when the lease starts, pub/sub included */
  redisUrl: string;
  /** a database on a Postgres cluster of its own, so roles made by a test are its own too */
  createDatabase(template?: DatabaseTemplate): Promise<string>;
  release(): Promise<void>;
}

async function takeSlot(control: Control): Promise<number> {
  const deadline = Date.now() + 5 * 60_000;
  while (Date.now() < deadline) {
    for (let slot = 1; slot <= SLOTS; slot += 1) {
      if (await control.claim(`slot:${slot}`)) return slot;
    }
    await Bun.sleep(200);
  }
  throw new Error(`all ${SLOTS} test slots stayed busy`);
}

async function emptyRedis(service: Service, slot: number): Promise<string> {
  const inside = redisPort(slot);
  const url = `redis://127.0.0.1:${service.port(inside)}`;
  const probe = new Bun.RedisClient(url, { autoReconnect: false });
  const running = await probe
    .connect()
    .then(
      () => probe.send("PING", []).then(() => true),
      () => false,
    )
    .catch(() => false);
  probe.close();
  // started on the first lease of the slot, it fails harmlessly when it is already up
  if (!running) await execIn(service.name, ["redis-server", "--port", `${inside}`, ...REDIS_FLAGS]);
  const client = await redisClient(url);
  await client.send("FLUSHALL", []);
  client.close();
  return url;
}

// what an earlier holder of the slot left behind, a killed one included
async function emptyCluster(cluster: Cluster): Promise<void> {
  await withSql(cluster.url("postgres"), async (sql) => {
    for (const name of await databaseNames(sql, "^t_|_building$")) await dropDatabase(sql, name);
    // roles belong to the whole cluster, the next file must be able to make them anew
    for (const role of await roleNames(sql, "^mod_")) await sql.unsafe(`DROP ROLE ${quoted(role)}`);
  });
}

async function ensureTemplate(cluster: Cluster, template: DatabaseTemplate): Promise<void> {
  const building = `${template.name}_building`;
  await withSql(cluster.url("postgres"), async (sql) => {
    if (await databaseExists(sql, template.name)) return;
    await sql.unsafe(`CREATE DATABASE ${quoted(building)}`);
    await template.build(cluster.url(building));
    await sql.unsafe(`ALTER DATABASE ${quoted(building)} RENAME TO ${quoted(template.name)}`);
  });
}

/** A Postgres cluster and a Redis nobody else uses until released, on the shared containers */
export async function leaseTestStack(): Promise<TestStack> {
  const control = await holdControl();
  try {
    const slot = await takeSlot(control);
    const [redis, postgres] = await Promise.all([redisService(), postgresService()]);
    control.uses(postgres.name);
    const [redisUrl, cluster] = await Promise.all([
      emptyRedis(redis, slot),
      startCluster(postgres, slot),
    ]);
    await emptyCluster(cluster);
    return {
      redisUrl,
      createDatabase: async (template) => {
        if (template) await ensureTemplate(cluster, template);
        const name = randomName("t");
        await withSql(cluster.url("postgres"), (sql) =>
          sql.unsafe(
            `CREATE DATABASE ${quoted(name)}${template ? ` TEMPLATE ${quoted(template.name)}` : ""}`,
          ),
        );
        return cluster.url(name);
      },
      release: () => control.release(),
    };
  } catch (error: unknown) {
    await control.release();
    throw error;
  }
}
