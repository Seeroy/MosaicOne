import { settingId, SHARE_SETTING, SHARE_WRITE_SETTING, USER_SETTING } from "./settings.ts";
import { shareView } from "./share-view.ts";
import type { SharedTable } from "./shared-tables.ts";
import { quoted } from "./sql.ts";

// the policies of a table of a shared kind, one per command; with `mosaic.share` empty each means "own rows"

export interface Policy {
  command: "SELECT" | "INSERT" | "UPDATE" | "DELETE";
  using?: string;
  check?: string;
}

type Level = "read" | "write";

/** whether the row of `table`, spoken of as `row`, lies in what the opened grant covers */
function covered(schema: string, table: SharedTable, row: string, level: Level, depth = 0): string {
  if (table.role === "root" || table.parent.role === "root") {
    const resource = table.role === "root" ? table.key : table.via;
    // a write needs the grant to give one and the connection to have been opened to write
    const writing =
      level === "write"
        ? ` AND opened.level = 'write' AND current_setting('${SHARE_WRITE_SETTING}', true) = 'on'`
        : "";
    return `EXISTS (SELECT 1 FROM ${shareView(schema)} AS opened
      WHERE opened.id = ${settingId(SHARE_SETTING)} AND opened.kind = '${table.kind}'
        AND opened.owner_id = ${row}.user_id AND opened.resource_id = ${row}.${quoted(resource)}::text${writing})`;
  }
  const parent = `up${depth}`;
  return `EXISTS (SELECT 1 FROM ${quoted(schema)}.${quoted(table.parent.table)} AS ${parent}
    WHERE ${parent}.${quoted(table.target)} = ${row}.${quoted(table.via)} AND ${parent}.user_id = ${row}.user_id
      AND ${covered(schema, table.parent, parent, level, depth + 1)})`;
}

export function sharedPolicies(schema: string, table: SharedTable): Policy[] {
  const actor = settingId(USER_SETTING);
  const grantor = `(SELECT opened.owner_id FROM ${shareView(schema)} AS opened WHERE opened.id = ${settingId(SHARE_SETTING)})`;
  const row = quoted(table.table);
  const mine = `user_id = ${actor}`;
  // comes first so that a query that opens nothing keeps the index on `user_id`
  const either = `user_id = ANY (ARRAY[${actor}, ${grantor}])`;
  const reached = (level: Level): string =>
    `${either} AND (${mine} OR ${covered(schema, table, row, level)})`;
  if (table.role === "root") {
    // the shared thing itself is made and removed by its owner alone; a record may also be changed by a writer
    const update = table.record ? reached("write") : mine;
    return [
      { command: "SELECT", using: reached("read") },
      { command: "INSERT", check: mine },
      { command: "UPDATE", using: update, check: update },
      { command: "DELETE", using: mine },
    ];
  }
  return [
    { command: "SELECT", using: reached("read") },
    { command: "INSERT", check: reached("write") },
    { command: "UPDATE", using: reached("write"), check: reached("write") },
    { command: "DELETE", using: reached("write") },
  ];
}
