import { AsyncLocalStorage } from "node:async_hooks";
import type { ShareLevel } from "./access.ts";

/** one opened grant of a shared calendar, as the scoping of the core models reads it (ADR-0079) */
export interface SharedAccess {
  grantId: string;
  /** the account the work is done for, which the scope refuses to serve for anybody else */
  recipientId: string;
  ownerId: string;
  ownerName: string;
  /** the id of the shared calendar */
  resourceId: string;
  level: ShareLevel;
}

const scope = new AsyncLocalStorage<SharedAccess>();

/** Awaits inside: Prisma runs a query on `then` and would otherwise run it outside the scope */
export const withShare = <T>(access: SharedAccess, work: () => T | PromiseLike<T>): Promise<T> =>
  scope.run(access, async () => await work());

export const sharedScope = (): SharedAccess | undefined => scope.getStore();
