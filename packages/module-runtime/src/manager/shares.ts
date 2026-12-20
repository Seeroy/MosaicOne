import type { ShareTitle } from "@mosaic/sdk";
import type { ModuleContribution } from "../contributions.ts";
import type { ModuleInstance, ShareNamesRequest } from "../instance.ts";
import { admit, type ModuleAccess } from "./access.ts";

export type ShareKind = Pick<ModuleContribution["shares"][number], "kind" | "title" | "entity"> & {
  slug: string;
};

export const shareKindsOf = (contributions: readonly ModuleContribution[]): ShareKind[] =>
  contributions.flatMap(({ slug, shares }) =>
    shares.map(({ kind, title, entity }) => ({ slug, kind, title, entity })),
  );

/** names as their owner has them; nothing when the package does not work for the owner */
export async function namesOfShares(
  access: ModuleAccess,
  instance: ModuleInstance | undefined,
  kind: string,
  request: ShareNamesRequest,
): Promise<ShareTitle[]> {
  if (!instance || request.ids.length === 0) return [];
  await admit(access, request.userId, instance.slug);
  return instance.describeShares(kind, request);
}
