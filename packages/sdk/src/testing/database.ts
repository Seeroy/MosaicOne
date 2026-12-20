import { readdir } from "node:fs/promises";
import { holdControl } from "./control.ts";
import { dropClosedDatabase, quoted, randomName, startCluster, withSql } from "./postgres.ts";
import { postgresService } from "./services.ts";

export interface TestDatabase {
  url: string;
  /** drops the database and lets the shared services go */
  stop(): Promise<void>;
}

/** An empty database of its own on the shared Postgres 18 of the tests */
export async function createTestDatabase(): Promise<TestDatabase> {
  const control = await holdControl();
  try {
    const service = await postgresService();
    control.uses(service.name);
    const cluster = await startCluster(service, 0);
    const admin = cluster.url("postgres");
    const name = randomName("s");
    await withSql(admin, (sql) => sql.unsafe(`CREATE DATABASE ${quoted(name)}`));
    return {
      url: cluster.url(name),
      stop: async () => {
        await withSql(admin, (sql) => dropClosedDatabase(sql, name));
        await control.release();
      },
    };
  } catch (error: unknown) {
    await control.release();
    throw error;
  }
}

export interface ModuleDatabaseOptions {
  slug: string;
  /** the `migrations` folder of the package */
  migrations: string | URL;
}

export interface ModuleDatabase extends TestDatabase {
  /** the schema the migrations ran in, to be set as the search path of the pool */
  schema: string;
}

/** A database with the migrations of a package applied in a schema of its own, as the hub does it */
export async function startModuleDatabase(options: ModuleDatabaseOptions): Promise<ModuleDatabase> {
  const schema = `mod_${options.slug.replaceAll("-", "_")}`;
  const folder =
    options.migrations instanceof URL ? options.migrations.pathname : options.migrations;
  const database = await createTestDatabase();
  try {
    await withSql(database.url, async (sql) => {
      await sql.unsafe(`CREATE SCHEMA ${quoted(schema)}`);
      await sql.unsafe(`SET search_path = ${quoted(schema)}`);
      for (const file of (await readdir(folder)).toSorted()) {
        if (file.endsWith(".sql")) await sql.unsafe(await Bun.file(`${folder}/${file}`).text());
      }
    });
  } catch (error: unknown) {
    await database.stop();
    throw error;
  }
  return { ...database, schema };
}
