import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  runAsSystem,
  SecretBox,
  type Transaction,
} from "@mosaic/core";
import { nextRun } from "@mosaic/scheduler";
import { Inject, Injectable } from "@nestjs/common";
import { z } from "zod";
import { SETTINGS_BOX } from "../modules/module-settings.controller.ts";
import { APP_KEYS, TABLES } from "./settings-tables.ts";

export const SETTINGS_ARCHIVE_LIMIT = 12 * 1024 * 1024;
const CONTEXT = "mosaic/settings-transfer/v1";
const Row = z.record(z.string(), z.json());
type Row = z.output<typeof Row>;
const Schedule = z.object({
  rrule: z.string(),
  local_start: z.string(),
  time_zone: z.string(),
  exdates: z.array(z.string()),
  skip_holidays: z.boolean(),
});
const Archive = z.strictObject({
  version: z.literal(1),
  author: z.uuid(),
  accounts: z.array(z.object({ id: z.uuid(), telegramId: z.string().regex(/^\d+$/) })),
  tables: z.record(z.string(), z.array(Row)),
});

type SettingsTable = (typeof TABLES)[number];
const ident = (name: string): string => `"${name.replaceAll('"', '""')}"`;
const tableName = (table: SettingsTable): string => `public.${ident(table.name)}`;

async function columns(tx: Transaction, table: SettingsTable): Promise<string[]> {
  const available = await tx.$queryRaw<{ column_name: string }[]>`
    SELECT column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = ${table.name}
    ORDER BY ordinal_position
  `;
  return available
    .map(({ column_name }) => column_name)
    .filter((name) => (table.only ? table.only.includes(name) : !table.omit?.includes(name)));
}

function parseArchive(archive: string, box: SecretBox): z.output<typeof Archive> {
  try {
    return Archive.parse(JSON.parse(box.open(archive, CONTEXT).plain));
  } catch {
    throw new AppError(CommonErrors.VALIDATION_FAILED);
  }
}

function translateSecrets(table: SettingsTable, row: Row, reseal: (value: string) => string): Row {
  for (const column of table.sealed ?? []) {
    const value = row[column];
    if (typeof value === "string") row[column] = reseal(value);
  }
  if (table.name === "app_setting") {
    const key = row["key"];
    const column =
      key === "telegram.connection" ? "token" : key === "web_push.vapid" ? "privateKey" : null;
    const value = row["value"];
    if (column && value && typeof value === "object" && !Array.isArray(value)) {
      const sealed = value[column];
      if (typeof sealed === "string") row["value"] = { ...value, [column]: reseal(sealed) };
    }
  }
  return row;
}

async function applyRows(
  tx: Transaction,
  table: SettingsTable,
  fields: string[],
  rows: Row[],
): Promise<number> {
  if (rows.length === 0) return 0;
  const name = tableName(table);
  const fieldsSql = fields.map(ident).join(", ");
  if (table.name === "user") {
    const changes = fields
      .filter((field) => field !== "id")
      .map((field) => `${ident(field)} = source.${ident(field)}`)
      .join(", ");
    return tx.$executeRawUnsafe(
      `
      UPDATE ${name} AS target SET ${changes}, updated_at = now()
      FROM jsonb_populate_recordset(NULL::${name}, $1::jsonb) AS source
      WHERE target.id = source.id
    `,
      JSON.stringify(rows),
    );
  }

  const keep = new Set([...table.key, "id", "user_id", "created_at"]);
  const changes = fields
    .filter((field) => !keep.has(field))
    .map((field) => `${ident(field)} = excluded.${ident(field)}`);
  if (table.name === "module_vault") {
    changes.push("revision = gen_random_uuid()", "lease_id = NULL", "lease_until = NULL");
  }
  const owner = table.user ? 'WHERE target."user_id" = excluded."user_id"' : "";
  const conflict =
    changes.length === 0 ? "DO NOTHING" : `DO UPDATE SET ${changes.join(", ")} ${owner}`;
  return tx.$executeRawUnsafe(
    `
    INSERT INTO ${name} AS target (${fieldsSql})
    SELECT ${fieldsSql} FROM jsonb_populate_recordset(NULL::${name}, $1::jsonb)
    ON CONFLICT (${table.key.map(ident).join(", ")}) ${conflict}
  `,
    JSON.stringify(rows),
  );
}

@Injectable()
export class SettingsTransfer {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @Inject(SETTINGS_BOX) private readonly box: SecretBox,
  ) {}

  async export(author: string): Promise<string> {
    return runAsSystem(() =>
      this.prisma.$transaction(
        async (tx) => {
          const accounts = await tx.user.findMany({ select: { id: true, telegramId: true } });
          const tables: z.output<typeof Archive>["tables"] = {};
          for (const table of TABLES) {
            const name = tableName(table);
            const selection = (await columns(tx, table)).map(ident).join(", ");
            const condition = table.name === "app_setting" ? "key = ANY($1::text[])" : table.filter;
            const where = condition ? `WHERE ${condition}` : "";
            const params = table.name === "app_setting" ? [APP_KEYS] : [];
            // The archive passes through JSON in Postgres so dates and decimals can be read by the destination schema
            const rows = await tx.$queryRawUnsafe<{ row: Row }[]>(
              `SELECT to_jsonb(settings) AS row FROM (SELECT ${selection} FROM ${name} ${where}) settings`,
              ...params,
            );
            tables[table.name] = rows.map(({ row }) =>
              translateSecrets(table, row, (value) => this.box.seal(this.box.open(value).plain)),
            );
          }
          const archive = this.box.seal(
            JSON.stringify({
              version: 1,
              author,
              accounts: accounts.map(({ id, telegramId }) => ({
                id,
                telegramId: String(telegramId),
              })),
              tables,
            }),
            CONTEXT,
          );
          if (archive.length > SETTINGS_ARCHIVE_LIMIT)
            throw new AppError(CommonErrors.VALIDATION_FAILED);
          return archive;
        },
        { isolationLevel: "RepeatableRead", timeout: 30_000 },
      ),
    );
  }

  async import(author: string, archive: string, sourceKey?: string) {
    let source: SecretBox;
    try {
      source = sourceKey ? new SecretBox(sourceKey, "") : this.box;
    } catch {
      throw new AppError(CommonErrors.VALIDATION_FAILED);
    }
    const backup = parseArchive(archive, source);

    return runAsSystem(() =>
      this.prisma.$transaction(
        async (tx) => {
          const accounts = await tx.user.findMany({ select: { id: true, telegramId: true } });
          const byTelegram = new Map(
            accounts.map((account) => [String(account.telegramId), account.id]),
          );
          const mapped = new Map(
            backup.accounts.map(({ id, telegramId }) => [
              id,
              id === backup.author ? author : byTelegram.get(telegramId),
            ]),
          );
          if (
            [...mapped.values()].some((id) => !id) ||
            new Set(mapped.values()).size !== mapped.size
          ) {
            throw new AppError(CommonErrors.VALIDATION_FAILED);
          }

          const now = new Date();
          let count = 0;
          for (const table of TABLES) {
            const fields = await columns(tx, table);
            const rows = (backup.tables[table.name] ?? [])
              .map((row) => {
                if (table.name === "app_setting" && !APP_KEYS.includes(String(row["key"]))) {
                  throw new AppError(CommonErrors.VALIDATION_FAILED);
                }
                const ownerKey = table.user ? "user_id" : table.name === "user" ? "id" : undefined;
                if (ownerKey) {
                  const owner = mapped.get(String(row[ownerKey]));
                  if (!owner) throw new AppError(CommonErrors.VALIDATION_FAILED);
                  row[ownerKey] = owner;
                }
                if (table.name === "scheduled_fire") {
                  const schedule = Schedule.parse(row);
                  const next = nextRun(
                    {
                      rrule: schedule.rrule,
                      localStart: schedule.local_start,
                      timeZone: schedule.time_zone,
                      exdates: schedule.exdates,
                      skipHolidays: schedule.skip_holidays,
                    },
                    now,
                  );
                  if (!next) return null;
                  row["fire_at"] = next.toISOString();
                }
                return translateSecrets(table, row, (value) =>
                  this.box.seal(source.open(value).plain),
                );
              })
              .filter((row) => row !== null);
            const savedFields = fields.filter((field) =>
              rows.every((row) => Object.hasOwn(row, field)),
            );
            const written = await applyRows(tx, table, savedFields, rows);
            if (written !== rows.length) throw new AppError(CommonErrors.VALIDATION_FAILED);
            count += written;
          }
          const telegramChanged =
            backup.tables["app_setting"]?.some(
              (row) => row["key"] === "telegram.connection" || row["key"] === "telegram.mini_app",
            ) ?? false;
          return { written: count, telegramChanged };
        },
        { isolationLevel: "Serializable", timeout: 30_000 },
      ),
    );
  }
}
