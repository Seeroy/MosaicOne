import { AsyncLocalStorage } from "node:async_hooks";
import type { ShareOpening } from "@mosaic/core";
import { PermissionDenied } from "./permission-denied.ts";

// the core decides whom a call into a module works for, and the module cannot name anybody else (ADR-0074)

interface Binding {
  userId: string;
  /** inside a host: the signed proof that goes back to the core with every call */
  ticket?: string | undefined;
  /** what this one entry may open of what was shared with the user, nothing unless said (ADR-0079) */
  share?: ShareOpening | undefined;
}

const storage = new AsyncLocalStorage<Binding>();

export const boundUser = (): string | undefined => storage.getStore()?.userId;

export const boundTicket = (): string | undefined => storage.getStore()?.ticket;

export const boundShare = (): ShareOpening | undefined => storage.getStore()?.share;

/** the ticket stays with its user through nested calls, the right to open shared data never does */
export function bindUser<T>(
  userId: string,
  work: () => T,
  { ticket, share }: Pick<Binding, "ticket" | "share"> = {},
): T {
  const parent = storage.getStore();
  const kept = ticket ?? (parent?.userId === userId ? parent.ticket : undefined);
  return storage.run(
    { userId, ...(kept !== undefined && { ticket: kept }), ...(share && { share: { ...share } }) },
    work,
  );
}

/** for work that must not inherit the user of whoever happens to be around */
export const unbound = <T>(work: () => T): T => storage.exit(work);

export function requireBoundUser(slug: string, userId: unknown): void {
  const bound = boundUser();
  if (bound === undefined) {
    throw new PermissionDenied(`${slug}: no call of the core is running for a user`);
  }
  if (userId !== bound) {
    throw new PermissionDenied(`${slug}: a call may only name the user it was made for`);
  }
}
