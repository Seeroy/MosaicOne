import {
  accountLabel,
  accountName,
  AppError,
  CommonErrors,
  type Database,
  endShares,
  InjectPrisma,
  InjectRedis,
  quotable,
  runAsSystem,
} from "@mosaic/core";
import type { User } from "@mosaic/db";
import { moduleSchemas } from "@mosaic/instance";
import { Inject, Injectable, Logger, type OnApplicationShutdown } from "@nestjs/common";
import type { Redis } from "ioredis";
import { Pool } from "pg";
import { type Counts, deleteModuleRows } from "../data/delete-rows.ts";
import { DATA_DATABASE_URL, DataService, type FilesPlan } from "../data/data.service.ts";
import { SessionRevocations } from "../auth/session-revocations.ts";
import { BotService } from "../telegram/bot.service.ts";
import { inUserTransaction } from "../data/user-transaction.ts";
import { ProfileService } from "./profile.service.ts";
import { AccountErrors } from "./accounts.errors.ts";
import { AccountBlocking, type BlockResult } from "./blocking.service.ts";
import { eraseAccountRows } from "./erase-account-rows.ts";
import { purgeAccountKeys, purgeQueuedJobs } from "./purge-queued.ts";

export type ErasedBy = { kind: "self" } | { kind: "administrator"; id: string };

// a run that was told to stop gets this long to finish before its rows are taken from under it
const RUN_STOP_WAIT_MS = 4_000;
const ATTEMPTS = 3;
const FOREIGN_KEY_VIOLATION = "23503";

/** What deleting an account does, whoever asks: the person from Settings or the administrator (ADR-0081) */
@Injectable()
export class AccountErasure implements OnApplicationShutdown {
  private readonly logger = new Logger("AccountErasure");
  private readonly pool: Pool;

  constructor(
    @Inject(DATA_DATABASE_URL) databaseUrl: string,
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly data: DataService,
    private readonly blocking: AccountBlocking,
    private readonly revocations: SessionRevocations,
    private readonly bot: BotService,
    private readonly profiles: ProfileService,
  ) {
    this.pool = new Pool({ connectionString: databaseUrl, max: 2 });
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }

  /** the word the account has to type: its name for an administrator removing it, a fixed word for itself */
  async nameOf(userId: string): Promise<string> {
    return accountName(await this.find(userId));
  }

  async erase(userId: string, by: ErasedBy): Promise<Counts> {
    const target = await this.find(userId);
    // the check and the shutting out are one step: two administrators leaving together cannot both pass it
    const closed = await this.closeDoor(target, by);
    const counts: Counts = {};
    let work: Set<string>;
    let plan: FilesPlan;
    try {
      // what runs is told to stop first, so that none of it writes into what is deleted next
      await this.blocking.awaitRuns(userId, RUN_STOP_WAIT_MS);
      work = await this.workIds(userId);
      plan = await this.data.planFilesOf(userId);
      counts["share_grant"] = await endShares(
        this.prisma,
        { accountId: userId },
        { received: true },
      );
      await this.rows(target, by, counts);
    } catch (error: unknown) {
      // the account stays whole: the way in is opened again and no file was touched
      await this.blocking.reopen(userId, closed, target.blockedAt).catch((reason: unknown) => {
        this.logger.error(`the account ${userId} was not opened again: ${String(reason)}`);
      });
      throw error;
    }
    // the rows are gone for good, what is left is cleaning that may be repeated by hand
    await this.sweep(target, work, plan, counts);
    return counts;
  }

  private async closeDoor(target: User, by: ErasedBy): Promise<BlockResult> {
    const client = await this.pool.connect();
    try {
      await client.query("SELECT pg_advisory_lock(hashtext('mosaic:account-erasure'))");
      await this.guard(target.id, target.role, by);
      return await this.blocking.shutOutForDeletion(target.id);
    } finally {
      await client.query("SELECT pg_advisory_unlock(hashtext('mosaic:account-erasure'))");
      client.release();
    }
  }

  /** after the commit: bytes, folders, queued jobs and what a late write left, each step on its own */
  private async sweep(
    target: User,
    work: Set<string>,
    plan: FilesPlan,
    counts: Counts,
  ): Promise<void> {
    const userId = target.id;
    const step = async (name: string, run: () => Promise<void>): Promise<void> => {
      try {
        await run();
      } catch (error: unknown) {
        this.logger.error(`after deleting ${userId}, ${name} did not finish: ${String(error)}`);
      }
    };
    await step("files", async () => {
      Object.assign(counts, await this.data.eraseFilesPlanned(userId, plan));
    });
    await step("avatar", () => this.profiles.dropAvatar(target));
    await step("queued jobs", async () => {
      counts["queued_job"] = await purgeQueuedJobs(this.redis, userId, work);
    });
    // a late write of a module that was still running leaves nothing behind
    await step("late module rows", () => this.sweepModules(userId, counts));
    await step("queued jobs again", async () => {
      counts["queued_job"] =
        (counts["queued_job"] ?? 0) + (await purgeQueuedJobs(this.redis, userId, work));
    });
    await step("keys", async () => {
      counts["redis_key"] = await purgeAccountKeys(this.redis, userId);
    });
    this.revocations.publishAccount(userId);
    await this.bot.dropMenu(target.telegramId).catch((error: unknown) => {
      this.logger.warn(`the menu of a deleted account was not taken back: ${String(error)}`);
    });
  }

  private async find(userId: string): Promise<User> {
    const user = await runAsSystem(() => this.prisma.user.findUnique({ where: { id: userId } }));
    if (!user) throw new AppError(CommonErrors.NOT_FOUND);
    return user;
  }

  /** an administrator is never taken away by another, and never leaves the hub without one */
  private async guard(userId: string, role: User["role"], by: ErasedBy): Promise<void> {
    if (role !== "administrator") return;
    if (by.kind === "administrator" && by.id !== userId)
      throw new AppError(AccountErrors.ACCOUNT_ADMINISTRATOR_KEPT);
    // one that is being deleted right now is already shut out and does not count as staying
    const others = await runAsSystem(() =>
      this.prisma.user.count({
        where: { role: "administrator", id: { not: userId }, blockedAt: null },
      }),
    );
    if (others === 0) throw new AppError(AccountErrors.ACCOUNT_IS_LAST_ADMINISTRATOR);
  }

  /** ids of what the account has in queues, since a job names the run or the question and not always the owner */
  private async workIds(userId: string): Promise<Set<string>> {
    const found = await this.pool.query<{ id: string }>(
      `SELECT id::text FROM agent_run WHERE user_id = $1 UNION ALL SELECT id::text FROM agent_ask WHERE user_id = $1
       UNION ALL SELECT id::text FROM background_task WHERE user_id = $1 UNION ALL SELECT id::text FROM job_run WHERE user_id = $1`,
      [userId],
    );
    return new Set(found.rows.map((row) => row.id));
  }

  private async sweepModules(userId: string, counts: Counts): Promise<void> {
    const schemas = await moduleSchemas(this.pool);
    const late: Counts = {};
    await inUserTransaction(this.pool, userId, (client) =>
      deleteModuleRows(client, this.pool, userId, schemas, late),
    );
    counts["late_module_rows"] = Object.values(late).reduce((sum, n) => sum + n, 0);
  }

  private async rows(target: User, by: ErasedBy, counts: Counts): Promise<void> {
    // the label comes first: it holds the name, so replacing the name alone would leave the handle behind
    const names = [
      ...new Set([
        accountLabel(target),
        quotable(accountLabel(target)),
        accountName(target),
        quotable(accountName(target)),
      ]),
    ];
    const schemas = await moduleSchemas(this.pool);
    for (let attempt = 1; ; attempt += 1) {
      const here: Counts = {};
      try {
        await inUserTransaction(this.pool, target.id, async (client) => {
          // two at once, or the last administrator leaving at the moment another does, meet here
          const admins = await client.query<{ id: string }>(
            `SELECT id FROM "user" WHERE role = 'administrator' OR id = $1 ORDER BY id FOR UPDATE`,
            [target.id],
          );
          if (!admins.rows.some((row) => row.id === target.id))
            throw new AppError(CommonErrors.NOT_FOUND);
          if (target.role === "administrator" && !admins.rows.some((row) => row.id !== target.id))
            throw new AppError(AccountErrors.ACCOUNT_IS_LAST_ADMINISTRATOR);
          await eraseAccountRows(client, { id: target.id, names }, schemas, this.pool, here);
          await client.query(
            `INSERT INTO deleted_account (account_id, role, "by", by_id, account_since, counts)
             VALUES ($1, $2::user_role, $3, $4, $5, $6::jsonb)`,
            [
              target.id,
              target.role,
              by.kind === "self" ? "self" : "administrator",
              by.kind === "self" ? null : by.id,
              target.createdAt,
              JSON.stringify({ ...counts, ...here }),
            ],
          );
        });
        Object.assign(counts, here);
        return;
      } catch (error: unknown) {
        const code =
          typeof error === "object" && error !== null && "code" in error ? error.code : "";
        // a run that was still writing put a row in after the delete passed its table: the whole step again
        if (code === FOREIGN_KEY_VIOLATION && attempt < ATTEMPTS) {
          await Bun.sleep(300 * attempt);
          continue;
        }
        throw error;
      }
    }
  }
}
