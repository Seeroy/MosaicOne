import { buildIcs } from "@mosaic/calendar";
import { type Database, redact, RequestContext } from "@mosaic/core";
import { type ModuleExport, queryAsUser, schemaName } from "@mosaic/module-runtime";
import type { Pool } from "pg";
import { type ArchiveFiles, type ArchiveSources, json, text } from "./export-files.ts";
import { moduleScopes, scopedTable } from "./module-scopes.ts";

export async function installedModules(prisma: Database): Promise<string[]> {
  const rows = await prisma.modulePackage.findMany({ select: { slug: true } });
  return rows.map((row) => row.slug);
}

/** The tables of a module that hold rows of an owner */
export async function moduleTables(pool: Pool, slug: string): Promise<string[]> {
  const result = await pool.query<{ table_name: string }>(
    `SELECT c.table_name FROM information_schema.columns c
     WHERE c.table_schema = $1 AND c.column_name = 'user_id' ORDER BY c.table_name`,
    [schemaName(slug)],
  );
  return result.rows.map((row) => row.table_name);
}

/** The files a module gave through `ctx.export`, in its folder of the archive */
function moduleFiles(found: ModuleExport): Array<[string, Uint8Array]> {
  const folder = `modules/${found.slug}`;
  if ("error" in found) {
    return [[`${folder}/export-error.txt`, text(`${redact(found.error)}\n`)]];
  }
  const { data, files = [], calendar } = found.result;
  try {
    return [
      ...(data === undefined ? [] : [[`${folder}/export.json`, json(data)] as const]),
      ...files.map((file) => [`${folder}/files/${file.path}`, text(file.content)] as const),
      ...(calendar && calendar.length > 0
        ? [[`${folder}/calendar.ics`, text(buildIcs(calendar, { name: found.slug }))] as const]
        : []),
    ].map(([path, bytes]) => [path, bytes]);
  } catch (error: unknown) {
    return moduleFiles({ slug: found.slug, error: String(error) });
  }
}

export async function addModules(files: ArchiveFiles, sources: ArchiveSources): Promise<void> {
  const { prisma, pool } = sources;
  const userId = RequestContext.userId();
  const owner = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { language: true, timezone: true },
  });
  const given = await sources.modules.collectExports({
    userId,
    locale: owner.language,
    timeZone: owner.timezone,
  });
  for (const found of given) {
    for (const [path, bytes] of moduleFiles(found)) files[path] = bytes;
  }

  for (const slug of await installedModules(prisma)) {
    const schema = schemaName(slug);
    // a table with no `user_id` is read through its parent: the rows of nobody else are in the condition
    for (const { table, where } of await moduleScopes(pool, schema)) {
      const rows = await queryAsUser(
        pool,
        userId,
        `SELECT t.* FROM ${scopedTable(schema, table)} t WHERE ${where}`,
        [userId],
      );
      files[`modules/${slug}/${table}.json`] = json(rows.rows);
    }
  }
}
