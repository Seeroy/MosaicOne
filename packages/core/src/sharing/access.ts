import { moduleStates } from "../access/module-access.ts";
import { readRights } from "../access/rights.ts";
import type { Database } from "../db/user-scope.ts";
import { ACCOUNT_NAME_FIELDS, accountName } from "./names.ts";

/** the space of what the core itself keeps; every other space is the slug of a module */
export const CORE_SPACE = "core";

export type ShareLevel = "read" | "write";

/** a grant that holds right now, as the recipient may use it */
export interface LiveShare {
  grantId: string;
  ownerId: string;
  ownerName: string;
  recipientName: string;
  space: string;
  kind: string;
  resourceId: string;
  level: ShareLevel;
  /** the recipient counts it in their calendar and free time */
  inBrief: boolean;
}

export interface LiveShareFilter {
  space?: string | undefined;
  kind?: string | undefined;
  resourceId?: string | undefined;
  /** for the assistant: what the owner lets it read */
  assistant?: boolean | undefined;
  /** only what the recipient switched on for their own calendar and free time */
  inBrief?: boolean | undefined;
}

/** a package that is not installed serves nobody, its grants wait for it */
const serving = (states: ReadonlyMap<string, string>, space: string): boolean =>
  space === CORE_SPACE || states.get(space) === "on";

/** an owner who lost the right or the module is as good as silent until it is back */
export async function ownerMayServe(
  prisma: Database,
  ownerId: string,
  space: string,
): Promise<boolean> {
  if (!(await readRights(prisma, ownerId)).sharing) return false;
  return serving(await moduleStates(prisma, ownerId), space);
}

/** read anew at every call, so revoking, blocking and switching off hold from the next one */
export async function liveShares(
  prisma: Database,
  recipientId: string,
  filter: LiveShareFilter = {},
): Promise<LiveShare[]> {
  const rows = await prisma.shareGrant.findMany({
    where: {
      recipientId,
      state: "active",
      owner: { blockedAt: null },
      recipient: { blockedAt: null },
      ...(filter.space !== undefined && { space: filter.space }),
      ...(filter.kind !== undefined && { kind: filter.kind }),
      ...(filter.resourceId !== undefined && { resourceId: filter.resourceId }),
      ...(filter.assistant && { assistant: true }),
      ...(filter.inBrief && { inBrief: true }),
    },
    include: {
      owner: { select: ACCOUNT_NAME_FIELDS },
      recipient: { select: ACCOUNT_NAME_FIELDS },
    },
    orderBy: { id: "asc" },
  });
  if (rows.length === 0) return [];
  const own = await moduleStates(prisma, recipientId);
  const asked = new Map<string, Promise<boolean>>();
  const served = (ownerId: string, space: string): Promise<boolean> => {
    const key = `${ownerId}:${space}`;
    const known = asked.get(key) ?? ownerMayServe(prisma, ownerId, space);
    asked.set(key, known);
    return known;
  };
  const held = await Promise.all(
    rows.map(async (row) => serving(own, row.space) && (await served(row.ownerId, row.space))),
  );
  return rows.flatMap((row, index) =>
    held[index]
      ? [
          {
            grantId: row.id,
            ownerId: row.ownerId,
            ownerName: accountName(row.owner),
            recipientName: accountName(row.recipient),
            space: row.space,
            kind: row.kind,
            resourceId: row.resourceId,
            level: row.level,
            inBrief: row.inBrief,
          },
        ]
      : [],
  );
}
