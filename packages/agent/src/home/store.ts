import type { Database, Transaction } from "@mosaic/core";
import { type HomeState, readHome, storedHome } from "./board.ts";
import { digestOf } from "./pages/definition.ts";

export async function readStoredHome(
  prisma: Database | Transaction,
  side: readonly string[],
): Promise<HomeState> {
  const row = await prisma.homeSetting.findFirst();
  return readHome(row?.data, side);
}

/** The one row of the owner that holds the main screen */
export const loadHome = (prisma: Database, side: readonly string[]): Promise<HomeState> =>
  readStoredHome(prisma, side);

export async function lockHome(tx: Transaction, userId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 45))`;
}

// a consent lives only while its widget asks for exactly what was allowed, whoever changed the screen
async function dropStaleGrants(tx: Transaction, state: HomeState): Promise<void> {
  const asked = new Map(state.pages.map((page) => [page.artifactId, digestOf(page.sources)]));
  const grants = await tx.pageGrant.findMany();
  const stale = grants.filter((grant) => asked.get(grant.artifactId) !== grant.digest);
  if (stale.length > 0)
    await tx.pageGrant.deleteMany({ where: { id: { in: stale.map((grant) => grant.id) } } });
}

/** Reads, changes and writes the main screen under a lock: the api and a tool of the agent may write at once */
export function editHome<Result extends { state: HomeState }>(
  prisma: Database,
  userId: string,
  side: readonly string[],
  edit: (state: HomeState) => Result,
): Promise<{ before: HomeState; result: Result }> {
  return prisma.$transaction(async (tx) => {
    await lockHome(tx, userId);
    const before = await readStoredHome(tx, side);
    const result = edit(before);
    const data = storedHome(result.state);
    await tx.homeSetting.upsert({
      where: { userId },
      create: { userId, data },
      update: { data },
    });
    await dropStaleGrants(tx, result.state);
    return { before, result };
  });
}
