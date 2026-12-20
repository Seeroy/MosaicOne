import type { ModuleVault, VaultEntry, VaultRenew } from "@mosaic/sdk";
import { z } from "zod";
import type { CtxEnv } from "./env.ts";

const Entry = z.object({ value: z.string(), revision: z.string() });
const Lease = z.discriminatedUnion("status", [
  z.object({ status: z.literal("missing") }),
  z.object({ status: z.literal("changed"), entry: Entry }),
  z.object({ status: z.literal("busy") }),
  z.object({ status: z.literal("leased"), lease: z.string(), entry: Entry }),
]);

export interface RefreshTimes {
  /** what `renew` gets before its signal fires, well inside the lease of the core */
  renewMs: number;
  /** how long a caller waits for the one who is renewing */
  waitMs: number;
  pollMs: number;
}

const TIMES: RefreshTimes = { renewMs: 20_000, waitMs: 25_000, pollMs: 200 };
// the old token is already spent when this runs, so a passing failure must not lose the new one
const WRITE_ATTEMPTS = 4;

async function written(write: () => Promise<VaultEntry | null>): Promise<VaultEntry | null> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await write();
    } catch (error: unknown) {
      if (attempt === WRITE_ATTEMPTS) throw error;
      await Bun.sleep(250 * attempt);
    }
  }
}

export function ctxVault(call: CtxEnv["call"], times: RefreshTimes = TIMES): ModuleVault {
  const get: ModuleVault["get"] = async (userId, name) =>
    Entry.nullable().parse(await call("vault.get", { userId, name }));
  const replace: ModuleVault["replace"] = async (userId, name, revision, value) =>
    Entry.nullable().parse(await call("vault.replace", { userId, name, revision, value }));

  async function renewed(
    target: { userId: string; name: string },
    held: { lease: string; entry: VaultEntry },
    renew: VaultRenew,
  ): Promise<VaultEntry | null> {
    const { userId, name } = target;
    let value: string;
    try {
      value = await renew(held.entry.value, AbortSignal.timeout(times.renewMs));
    } catch (error: unknown) {
      await call("vault.release", { ...target, lease: held.lease });
      throw error;
    }
    const stored = await written(() => replace(userId, name, held.entry.revision, value));
    // the owner linked the account again or removed it meanwhile: their word wins
    return stored ?? get(userId, name);
  }

  return {
    get,
    replace,
    async set(userId, name, value) {
      return Entry.parse(await call("vault.set", { userId, name, value }));
    },
    async delete(userId, name) {
      return z.boolean().parse(await call("vault.delete", { userId, name }));
    },
    async names(userId, prefix) {
      return z.array(z.string()).parse(await call("vault.names", { userId, prefix: prefix ?? "" }));
    },
    async refresh(userId, name, revision, renew) {
      const deadline = Date.now() + times.waitMs;
      for (;;) {
        const found = Lease.parse(await call("vault.lease", { userId, name, revision }));
        switch (found.status) {
          case "missing":
            return null;
          case "changed":
            return found.entry;
          case "leased":
            return renewed({ userId, name }, found, renew);
          case "busy":
            if (Date.now() >= deadline) {
              throw new Error(`The secret ${name} is still being renewed, try again in a minute`);
            }
            await Bun.sleep(times.pollMs);
            break;
          default:
            found satisfies never;
        }
      }
    },
  };
}
