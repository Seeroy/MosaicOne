import type { Database } from "@mosaic/core";
import { SecretBox, withStorageRoom } from "@mosaic/core";
import type { VaultEntry } from "@mosaic/sdk";
import { asOwner } from "../as-owner.ts";

/** how long a renewal keeps others out; a holder that died frees the secret after it */
const VAULT_LEASE_MS = 60_000;
const MAX_VAULT_NAMES = 100;

type VaultLease =
  | { status: "missing" }
  /** somebody else wrote a new value, nothing is left to renew */
  | { status: "changed"; entry: VaultEntry }
  | { status: "busy" }
  | { status: "leased"; lease: string; entry: VaultEntry };

/** What the core does behind `ctx.vault`; the module is named by the gateway, never by itself */
export interface VaultSink {
  get(slug: string, userId: string, name: string): Promise<VaultEntry | null>;
  set(slug: string, userId: string, name: string, value: string): Promise<VaultEntry>;
  replace(
    slug: string,
    userId: string,
    name: string,
    revision: string,
    value: string,
  ): Promise<VaultEntry | null>;
  delete(slug: string, userId: string, name: string): Promise<boolean>;
  names(slug: string, userId: string, prefix: string): Promise<string[]>;
  lease(slug: string, userId: string, name: string, revision: string): Promise<VaultLease>;
  release(slug: string, userId: string, name: string, lease: string): Promise<void>;
}

export function createVaultSink(
  prisma: Database,
  secret: string,
  now: () => Date = () => new Date(),
): VaultSink {
  const box = new SecretBox(secret);
  const entryOf = (row: { sealed: string; revision: string }): VaultEntry => ({
    value: box.open(row.sealed).plain,
    revision: row.revision,
  });
  const find = (moduleSlug: string, name: string) =>
    prisma.moduleVault.findFirst({ where: { moduleSlug, name } });
  const fresh = (value: string) => ({
    sealed: box.seal(value),
    revision: crypto.randomUUID(),
    leaseId: null,
    leaseUntil: null,
  });
  const replace: VaultSink["replace"] = (moduleSlug, userId, name, revision, value) =>
    asOwner(userId, async () => {
      const data = fresh(value);
      // one conditional statement, so two writers over one revision cannot both succeed
      const changed = await prisma.moduleVault.updateMany({
        where: { moduleSlug, name, revision },
        data,
      });
      return changed.count === 1 ? { value, revision: data.revision } : null;
    });

  return {
    replace,
    get: (slug, userId, name) =>
      asOwner(userId, async () => {
        const row = await find(slug, name);
        return row ? entryOf(row) : null;
      }),
    set: (moduleSlug, userId, name, value) =>
      asOwner(userId, async () => {
        const known = (await find(moduleSlug, name)) !== null;
        if (!known) {
          const stored = await prisma.moduleVault.count({ where: { moduleSlug } });
          if (stored >= MAX_VAULT_NAMES) {
            throw new Error(`${moduleSlug} already keeps ${MAX_VAULT_NAMES} secrets for the owner`);
          }
        }
        const data = fresh(value);
        // a new name needs room, a renewed token is never lost for want of it
        const bytes = known ? 0 : Buffer.byteLength(data.sealed);
        await withStorageRoom(prisma, { userId, bytes }, () =>
          prisma.moduleVault.upsert({
            where: { userId_moduleSlug_name: { userId, moduleSlug, name } },
            create: { userId, moduleSlug, name, ...data },
            update: data,
          }),
        );
        return { value, revision: data.revision };
      }),
    delete: (moduleSlug, userId, name) =>
      asOwner(userId, async () => {
        const gone = await prisma.moduleVault.deleteMany({ where: { moduleSlug, name } });
        return gone.count > 0;
      }),
    names: (moduleSlug, userId, prefix) =>
      asOwner(userId, async () => {
        const rows = await prisma.moduleVault.findMany({
          where: { moduleSlug, name: { startsWith: prefix } },
          select: { name: true },
          orderBy: { name: "asc" },
        });
        return rows.map((row) => row.name);
      }),
    lease: (moduleSlug, userId, name, revision) =>
      asOwner(userId, async (): Promise<VaultLease> => {
        const lease = crypto.randomUUID();
        const at = now();
        const taken = await prisma.moduleVault.updateMany({
          where: {
            moduleSlug,
            name,
            revision,
            OR: [{ leaseUntil: null }, { leaseUntil: { lt: at } }],
          },
          data: { leaseId: lease, leaseUntil: new Date(at.getTime() + VAULT_LEASE_MS) },
        });
        const row = await find(moduleSlug, name);
        if (!row) return { status: "missing" };
        if (row.revision !== revision) return { status: "changed", entry: entryOf(row) };
        return taken.count === 1
          ? { status: "leased", lease, entry: entryOf(row) }
          : { status: "busy" };
      }),
    release: (moduleSlug, userId, name, lease) =>
      asOwner(userId, async () => {
        await prisma.moduleVault.updateMany({
          where: { moduleSlug, name, leaseId: lease },
          data: { leaseId: null, leaseUntil: null },
        });
      }),
  };
}
