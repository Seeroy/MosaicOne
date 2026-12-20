import { type AppError, type Database, hiddenModules, moduleRefusal } from "@mosaic/core";

/** Which packages work for which account; the manager asks it before any of their code runs */
export interface ModuleAccess {
  hidden(userId: string): Promise<ReadonlySet<string>>;
  refusal(userId: string, slug: string): Promise<AppError | null>;
}

export const databaseAccess = (prisma: Database): ModuleAccess => ({
  hidden: (userId) => hiddenModules(prisma, userId),
  refusal: (userId, slug) => moduleRefusal(prisma, userId, slug),
});

/** every package for everybody, for a manager that runs without accounts, as in a test of a package */
export const OPEN_ACCESS: ModuleAccess = {
  hidden: async () => new Set(),
  refusal: async () => null,
};

export async function admit(access: ModuleAccess, userId: string, slug: string): Promise<void> {
  const refusal = await access.refusal(userId, slug);
  if (refusal) throw refusal;
}

/** the entries of the packages that work for the account */
export async function givenTo<Value>(
  access: ModuleAccess,
  userId: string,
  entries: Iterable<readonly [string, Value]>,
): Promise<Map<string, Value>> {
  const hidden = await access.hidden(userId);
  return new Map([...entries].filter(([slug]) => !hidden.has(slug)));
}
