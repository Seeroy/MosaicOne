import { endShares, type SharingStore, tellOwnersWidened } from "@mosaic/core";
import type { Manifest } from "@mosaic/sdk";

const tablesOf = ({ root, members }: Manifest["shares"][number]): string[] =>
  [root, ...members].map(({ table }) => table);

/** after an update: grants of a kind that is gone end, and owners of one that shows more are told */
export async function followShares(
  prisma: SharingStore,
  installed: Manifest,
  next: Manifest,
): Promise<void> {
  const gone: string[] = [];
  for (const before of installed.shares) {
    const after = next.shares.find(({ kind }) => kind === before.kind);
    if (!after) {
      gone.push(before.kind);
      continue;
    }
    const had = new Set(tablesOf(before));
    if (tablesOf(after).some((table) => !had.has(table))) {
      await tellOwnersWidened(prisma, next.slug, after);
    }
  }
  if (gone.length > 0) await endShares(prisma, { space: next.slug, kinds: gone });
}
