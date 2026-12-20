import { runAsSystem } from "../context/request-context.ts";
import type { Database, Transaction } from "../db/user-scope.ts";
import { AppError } from "../errors/app-error.ts";
import type { ErrorCode } from "../errors/error-catalog.ts";
import { LimitErrors, MIB } from "./limits.ts";
import { readLimits } from "./rights.ts";

// what an account keeps on the hub, and the room it is given for it (ADR-0078)

/** a write that never reported back stops holding its room after this long */
const HOLD_MS = 15 * 60 * 1000;

export interface StorageUsage {
  /** every version of every file, the trash included */
  files: number;
  memory: number;
  /** the tables of modules, as the worker last measured them */
  moduleData: number;
  /** what modules and pages keep in the tables of the core */
  moduleState: number;
  total: number;
}

interface UsageRow {
  files: bigint;
  memory: bigint;
  module_data: bigint;
  module_state: bigint;
}

export async function readStorageUsage(
  prisma: Pick<Database | Transaction, "$queryRaw">,
  userId: string,
): Promise<StorageUsage> {
  const [row] = await runAsSystem(
    () => prisma.$queryRaw<UsageRow[]>`
      SELECT
        (SELECT coalesce(sum(v.size), 0) FROM artifact_version v JOIN artifact a ON a.id = v.artifact_id
          WHERE v.user_id = ${userId}::uuid AND a.memory_path IS NULL)::bigint AS files,
        (SELECT coalesce(sum(v.size), 0) FROM artifact_version v JOIN artifact a ON a.id = v.artifact_id
          WHERE v.user_id = ${userId}::uuid AND a.memory_path IS NOT NULL)::bigint AS memory,
        (SELECT coalesce(sum(module_bytes), 0) FROM account_storage
          WHERE user_id = ${userId}::uuid)::bigint AS module_data,
        ((SELECT coalesce(sum(octet_length(value::text)), 0) FROM module_kv WHERE user_id = ${userId}::uuid)
          + (SELECT coalesce(sum(octet_length(sealed)), 0) FROM module_vault WHERE user_id = ${userId}::uuid)
          + (SELECT coalesce(sum(bytes), 0) FROM page_state WHERE user_id = ${userId}::uuid))::bigint
          AS module_state`,
  );
  const files = Number(row?.files ?? 0);
  const memory = Number(row?.memory ?? 0);
  const moduleData = Number(row?.module_data ?? 0);
  const moduleState = Number(row?.module_state ?? 0);
  return {
    files,
    memory,
    moduleData,
    moduleState,
    total: files + memory + moduleData + moduleState,
  };
}

export interface RoomRequest {
  userId: string;
  /** how many bytes the write adds; nothing is asked of a write that adds none */
  bytes: number;
  /** the limit of the installation over the same bytes, where there is one, and its own error */
  installation?: { quotaBytes: number; full: ErrorCode } | undefined;
}

/** how much an account may keep: its own limit or that of the installation, whichever is less */
export async function storageQuota(
  prisma: Database,
  userId: string,
  installationBytes?: number,
): Promise<number | null> {
  const limits = await readLimits(prisma, userId);
  const own = limits === null ? Infinity : limits.storageMb * MIB;
  const quota = Math.min(own, installationBytes ?? Infinity);
  return Number.isFinite(quota) ? quota : null;
}

async function holdRoom(prisma: Database, request: RoomRequest): Promise<string | null> {
  const { userId, bytes, installation } = request;
  const limits = await readLimits(prisma, userId);
  const own = limits === null ? Infinity : limits.storageMb * MIB;
  const quota = Math.min(own, installation?.quotaBytes ?? Infinity);
  if (!Number.isFinite(quota)) return null;
  const refusal = (used: number): AppError => {
    const code = installation && installation.quotaBytes <= own ? installation.full : null;
    return new AppError(code ?? LimitErrors.ACCOUNT_STORAGE_FULL, {
      params: { limit: Math.floor(quota / MIB), used: Math.ceil(used / MIB) },
    });
  };
  return runAsSystem(() =>
    prisma.$transaction(async (tx) => {
      // writes of one account measure one after another, in whatever process they run
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 78))`;
      await tx.storageHold.deleteMany({
        where: { userId, createdAt: { lt: new Date(Date.now() - HOLD_MS) } },
      });
      const held = await tx.storageHold.aggregate({ where: { userId }, _sum: { bytes: true } });
      const used = (await readStorageUsage(tx, userId)).total + Number(held._sum.bytes ?? 0);
      if (used + bytes > quota) throw refusal(used);
      const hold = await tx.storageHold.create({ data: { userId, bytes }, select: { id: true } });
      return hold.id;
    }),
  );
}

/** The room is held while the write runs, so writes side by side cannot all fit into the last of it */
export async function withStorageRoom<Result>(
  prisma: Database,
  request: RoomRequest,
  write: () => Promise<Result>,
): Promise<Result> {
  const hold = request.bytes > 0 ? await holdRoom(prisma, request) : null;
  try {
    return await write();
  } finally {
    // the rows the write left now count by themselves
    if (hold !== null)
      await runAsSystem(() => prisma.storageHold.deleteMany({ where: { id: hold } }));
  }
}

export async function requireFileSize(
  prisma: Database,
  userId: string,
  bytes: number,
): Promise<void> {
  const limits = await readLimits(prisma, userId);
  if (limits !== null && bytes > limits.fileMb * MIB)
    throw new AppError(LimitErrors.ACCOUNT_FILE_TOO_LARGE, { params: { limit: limits.fileMb } });
}
