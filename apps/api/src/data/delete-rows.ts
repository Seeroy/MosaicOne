import type { Pool, PoolClient } from "pg";
import { moduleScopes, scopedTable } from "@mosaic/instance";

/** rows deleted, by table */
export type Counts = Record<string, number>;

/** children before parents, so that foreign keys let the delete through */
const CORE_TABLES = [
  "job_seen_item",
  "job_run",
  "job",
  "automation_run",
  "module_draft",
  "module_install_request",
  "tool_call",
  "telegram_run_message",
  "agent_run",
  "message",
  "conversation_part",
  "background_task",
  "conversation",
  "project_artifact",
  "project",
  "notification",
  "push_subscription",
  "scheduled_fire",
  "notification_hold",
  "calendar_event_exception",
  "calendar_event",
  "calendar",
  "calendar_setting",
  "module_kv",
  "module_vault",
  "module_attachment",
  "module_user_secret",
  "ai_usage",
  "web_source",
  "budget_limit",
  "home_setting",
  "tour_progress",
  "page_grant",
  "page_state",
  "spending_limit",
  "mcp_server",
  "agent_skill",
  "agent_ask",
  "ask_setting",
  "theme_setting",
  "theme",
  "record_link",
  // the payloads of events quote what the rows above held
  "outbox_event",
] as const;

/** What can be cut by a date: the history and the counters, not the notes and settings */
const PERIOD_TABLES = [
  "tool_call",
  "telegram_run_message",
  "agent_run",
  "automation_run",
  "message",
  "notification",
  "agent_ask",
  "ai_usage",
] as const;

export async function deleteEverything(
  client: PoolClient,
  userId: string,
  counts: Counts,
): Promise<void> {
  for (const table of CORE_TABLES) {
    const result = await client.query(`DELETE FROM "${table}" WHERE user_id = $1`, [userId]);
    counts[table] = result.rowCount ?? 0;
  }
  // memory keeps its versions in Postgres only, so the rows are all there is; they go with the cascade
  const memory = await client.query(
    "DELETE FROM artifact WHERE user_id = $1 AND memory_path IS NOT NULL",
    [userId],
  );
  counts["memory_file"] = memory.rowCount ?? 0;
}

/** what belongs to the installation and not to a person; only the administrator takes it along */
export async function deleteInstanceRows(client: PoolClient, counts: Counts): Promise<void> {
  for (const table of ["telegram_stranger", "module_secret"]) {
    counts[table] = (await client.query(`DELETE FROM ${table}`)).rowCount ?? 0;
  }
}

export async function deleteBefore(
  client: PoolClient,
  userId: string,
  before: Date,
  counts: Counts,
): Promise<void> {
  // a summary retells the old messages, so it goes with them
  await client.query(
    "UPDATE conversation SET summary = NULL, summary_up_to = NULL WHERE user_id = $1",
    [userId],
  );
  await client.query(
    "UPDATE conversation_part SET summary = NULL, summary_up_to = NULL WHERE user_id = $1",
    [userId],
  );
  for (const table of PERIOD_TABLES) {
    const result = await client.query(
      `DELETE FROM "${table}" WHERE user_id = $1 AND created_at < $2`,
      [userId, before],
    );
    counts[table] = result.rowCount ?? 0;
  }
  // a task that ended before the date goes with its hidden conversation, one still going stays
  const tasks = await client.query<{ work_conversation_id: string }>(
    `DELETE FROM background_task WHERE user_id = $1 AND finished_at < $2
       RETURNING work_conversation_id`,
    [userId, before],
  );
  counts["background_task"] = tasks.rowCount ?? 0;
  await client.query(
    `DELETE FROM conversation c WHERE c.id = ANY($1::uuid[])
       AND NOT EXISTS (SELECT 1 FROM agent_run r WHERE r.conversation_id = c.id)`,
    [tasks.rows.map((row) => row.work_conversation_id)],
  );
  // parts left empty go too, except the one being talked in
  const parts = await client.query(
    `DELETE FROM conversation_part p WHERE p.user_id = $1 AND p.created_at < $2
       AND NOT EXISTS (SELECT 1 FROM message m WHERE m.part_id = p.id)
       AND NOT EXISTS (SELECT 1 FROM conversation c WHERE c.part_id = p.id)`,
    [userId, before],
  );
  counts["conversation_part"] = parts.rowCount ?? 0;
  await client.query(
    `UPDATE conversation_part p SET previous_id = NULL WHERE p.user_id = $1 AND p.previous_id IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM conversation_part o WHERE o.id = p.previous_id)`,
    [userId],
  );
}

/** the rows the core keeps on behalf of one module */
export async function deleteOwnedByModule(
  client: PoolClient,
  userId: string,
  slug: string,
  counts: Counts,
): Promise<void> {
  // what the module proposed goes with what it wrote
  const result = await client.query(
    "DELETE FROM module_draft WHERE user_id = $1 AND module_slug = $2",
    [userId, slug],
  );
  counts["module_draft"] = result.rowCount ?? 0;
  const asks = await client.query("DELETE FROM agent_ask WHERE user_id = $1 AND module_slug = $2", [
    userId,
    slug,
  ]);
  counts["agent_ask"] = asks.rowCount ?? 0;
  const kv = await client.query("DELETE FROM module_kv WHERE user_id = $1 AND module_slug = $2", [
    userId,
    slug,
  ]);
  counts["module_kv"] = kv.rowCount ?? 0;
  for (const table of ["module_vault", "module_attachment"]) {
    const gone = await client.query(
      `DELETE FROM ${table} WHERE user_id = $1 AND module_slug = $2`,
      [userId, slug],
    );
    counts[table] = gone.rowCount ?? 0;
  }
  const links = await client.query(
    `DELETE FROM record_link l USING module_package p WHERE l.user_id = $1 AND p.slug = $2
       AND (starts_with(l.a_type, p.module_id || '/') OR starts_with(l.b_type, p.module_id || '/'))`,
    [userId, slug],
  );
  counts["record_link"] = links.rowCount ?? 0;
  // events the module put on the calendar are its data too; the owner's own stay
  const events = await client.query(
    "DELETE FROM calendar_event WHERE user_id = $1 AND source = $2",
    [userId, `mod:${slug}`],
  );
  counts["calendar_event"] = events.rowCount ?? 0;
  // a page that saw data may have kept some of this module's, and nobody can tell which
  const kept = await client.query("DELETE FROM page_state WHERE user_id = $1 AND scope <> ''", [
    userId,
  ]);
  counts["page_state"] = kept.rowCount ?? 0;
}

/** children first, and a table without `user_id` through its parent, so no row of the person is left behind */
export async function deleteModuleRows(
  client: PoolClient,
  pool: Pool,
  userId: string,
  schemas: readonly string[],
  counts: Counts,
): Promise<void> {
  for (const schema of schemas) {
    for (const { table, where } of await moduleScopes(pool, schema)) {
      const result = await client.query(
        `DELETE FROM ${scopedTable(schema, table)} t WHERE ${where}`,
        [userId],
      );
      counts[`${schema.replace(/^mod_/, "")}.${table}`] = result.rowCount ?? 0;
    }
  }
}
