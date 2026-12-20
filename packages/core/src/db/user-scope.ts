import { createPrismaClient, USER_MODELS } from "@mosaic/db";
import { RequestContext } from "../context/request-context.ts";
import { AppError } from "../errors/app-error.ts";
import { ShareErrors } from "../sharing/errors.ts";
import { type SharedAccess, sharedScope } from "../sharing/shared-scope.ts";

const FILTERED = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
  "update",
  "updateMany",
  "updateManyAndReturn",
  "delete",
  "deleteMany",
]);
const CREATING = new Set(["create", "createMany", "createManyAndReturn"]);
const UPDATING = new Set(["update", "updateMany", "updateManyAndReturn"]);

type Data = Record<string, unknown>;

const isData = (value: unknown): value is Data => typeof value === "object" && value !== null;

function stamp(data: unknown, userId: string, model: string): unknown {
  if (Array.isArray(data)) return data.map((row: unknown) => stamp(row, userId, model));
  const row = isData(data) ? data : {};
  if (row["userId"] !== undefined && row["userId"] !== userId) {
    throw new Error(`${model}: userId differs from the request user`);
  }
  return { ...row, userId };
}

/** an update never moves a row to another account, whether the id is new or the same */
function staysWithOwner(data: unknown, model: string): void {
  for (const row of Array.isArray(data) ? data : [data]) {
    if (isData(row) && ("userId" in row || "user" in row))
      throw new Error(`${model}: an update may not change the owner of a row`);
  }
}

function scopedWhere(where: unknown, userId: string, model: string): Data {
  const filter = isData(where) ? where : {};
  if (filter["userId"] !== undefined && filter["userId"] !== userId) {
    throw new Error(`${model}: filter by another user`);
  }
  return { ...filter, userId };
}

const READING = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
]);

/** the part of the owner's calendar one opened grant reaches: the calendar itself, its events, their exceptions */
function sharedWhere(model: string, access: SharedAccess): Data | null {
  switch (model) {
    case "Calendar":
      return { userId: access.ownerId, id: access.resourceId };
    case "CalendarEvent":
      return { userId: access.ownerId, calendarId: access.resourceId };
    case "CalendarEventException":
      return { userId: access.ownerId, event: { calendarId: access.resourceId } };
    default:
      return null;
  }
}

/** a row may neither be moved to another calendar nor made of one */
function stayingIn(data: unknown, access: SharedAccess): Data {
  const row = isData(data) ? data : {};
  if ("calendar" in row || ("calendarId" in row && row["calendarId"] !== access.resourceId))
    throw new AppError(ShareErrors.SHARE_READ_ONLY);
  return row;
}

/** a shared calendar is read, its events and exceptions are written at `write`, the calendar itself never */
function sharedQuery(
  model: string,
  operation: string,
  given: Data,
  access: SharedAccess,
  actorId: string,
): Data | null {
  const reach = sharedWhere(model, access);
  if (reach === null) return null;
  if (access.recipientId !== actorId)
    throw new Error(`${model}: a grant of another account is open`);
  const reading = READING.has(operation);
  if (!reading && (model === "Calendar" || access.level !== "write"))
    throw new AppError(ShareErrors.SHARE_READ_ONLY);
  const filter = isData(given["where"]) ? given["where"] : {};
  if (filter["userId"] !== undefined && filter["userId"] !== access.ownerId)
    throw new Error(`${model}: filter by another user`);
  // an event a module put on a calendar stays read only for whoever it was shared with
  const ofModule = model === "CalendarEvent" && !reading && !CREATING.has(operation);
  const scoped: Data = { ...given };
  // a create has no filter to put the reach into: it is stamped below instead
  if (!CREATING.has(operation))
    scoped["where"] = { ...filter, AND: [reach, ...(ofModule ? [{ source: null }] : [])] };
  if (CREATING.has(operation)) {
    const wrapped = Array.isArray(given["data"]) ? given["data"] : [given["data"]];
    const made = wrapped.map((row: unknown) => {
      const data = stamp(stayingIn(row, access), access.ownerId, model);
      return model === "CalendarEvent" && isData(data)
        ? { ...data, calendarId: access.resourceId }
        : data;
    });
    scoped["data"] = Array.isArray(given["data"]) ? made : made[0];
  }
  if (operation === "update" || operation === "updateMany") {
    staysWithOwner(given["data"], model);
    stayingIn(given["data"], access);
  }
  if (operation === "upsert") {
    scoped["create"] = stamp(stayingIn(given["create"], access), access.ownerId, model);
    staysWithOwner(given["update"], model);
    stayingIn(given["update"], access);
  }
  return scoped;
}

/** does not cover raw SQL or nested include/create */
export function createScopedClient(databaseUrl: string) {
  return createPrismaClient(databaseUrl).$extends({
    name: "user-scope",
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          if (!USER_MODELS.has(model)) return query(args);
          const store = RequestContext.current();
          if (store?.system) return query(args);
          const userId = store?.userId;
          if (!userId) throw new Error(`${model}.${operation} needs a user context`);
          const access = sharedScope();
          if (access) {
            const given: unknown = args;
            const inside = sharedQuery(
              model,
              operation,
              isData(given) ? given : {},
              access,
              userId,
            );
            if (inside) return query(inside);
          }
          // spreading the union of every model's args is more than the compiler can represent
          const given: unknown = args;
          const scoped: Data = isData(given) ? { ...given } : {};
          if (FILTERED.has(operation))
            scoped["where"] = scopedWhere(scoped["where"], userId, model);
          if (CREATING.has(operation)) scoped["data"] = stamp(scoped["data"], userId, model);
          if (UPDATING.has(operation)) staysWithOwner(scoped["data"], model);
          if (operation === "upsert") {
            staysWithOwner(scoped["update"], model);
            scoped["where"] = scopedWhere(scoped["where"], userId, model);
            scoped["create"] = stamp(scoped["create"], userId, model);
          }
          return query(scoped);
        },
      },
    },
  });
}

export type Database = ReturnType<typeof createScopedClient>;

type TransactionCallback = Extract<
  Parameters<Database["$transaction"]>[0],
  (...args: never[]) => unknown
>;

/** The client inside `prisma.$transaction(async (tx) => ...)` */
export type Transaction = Parameters<TransactionCallback>[0];
