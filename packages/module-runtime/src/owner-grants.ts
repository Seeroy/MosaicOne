import { type Database, defineErrorCodes } from "@mosaic/core";
import { type Manifest, ManifestSchema } from "@mosaic/sdk";
import { HttpStatus } from "@nestjs/common";
import type { Trust } from "./installer.ts";

/** Rights an isolated module gets only from the owner's hand, on top of declaring them (ADR-0039) */
export const OWNER_GRANTS = ["artifacts", "aiProvider", "attachments"] as const;
export type OwnerGrant = (typeof OWNER_GRANTS)[number];

export const ModuleGrantErrors = defineErrorCodes({
  MODULE_GRANT_REQUIRED: {
    status: HttpStatus.FORBIDDEN,
    title: "The owner has not allowed this to the module",
  },
  MODULE_PROVIDER_ADDRESS: {
    status: HttpStatus.CONFLICT,
    title: "The AI connection points away from the address the module declares",
  },
});

/** What the check reads of a package */
export interface GrantedPackage {
  trust: Trust;
  manifest: unknown;
  publisherKey: string | null;
}

export interface StoredGrant {
  permission: string;
  publisherKey: string | null;
  hosts: readonly string[];
  grantedAt: Date;
}

/** The grants an isolated package asks for; built-in and trusted ones need none, they run inside the hub */
export function requestedGrants(trust: Trust, manifest: Manifest): OwnerGrant[] {
  if (trust !== "isolated") return [];
  return OWNER_GRANTS.filter((grant) => manifest.permissions[grant]);
}

/** What a grant of this permission covers, as the package stands now */
export const grantScope = (manifest: Manifest, permission: OwnerGrant): string[] =>
  // only a provider sends the owner's key anywhere
  permission === "aiProvider" ? manifest.permissions.network.toSorted() : [];

/** the package must still ask for it, keep the same publisher and list no new provider host */
export function grantHolds(pkg: GrantedPackage, grant: StoredGrant): boolean {
  const manifest = ManifestSchema.safeParse(pkg.manifest);
  if (!manifest.success) return false;
  const permission = OWNER_GRANTS.find((known) => known === grant.permission);
  if (!permission || !manifest.data.permissions[permission]) return false;
  if (grant.publisherKey !== pkg.publisherKey) return false;
  return grantScope(manifest.data, permission).every((host) => grant.hosts.includes(host));
}

export type OwnerGrantReader = (slug: string, permission: OwnerGrant) => Promise<boolean>;

/** Reads the database on every call, so a grant taken back stops the very next one */
export const readOwnerGrants =
  (prisma: Pick<Database, "modulePackage">): OwnerGrantReader =>
  async (slug, permission) => {
    const row = await prisma.modulePackage.findUnique({
      where: { slug },
      include: { grants: { where: { permission } } },
    });
    const grant = row?.grants[0];
    return row !== null && grant !== undefined && grantHolds(row, grant);
  };

/** Drops what an update no longer matches, so a later version cannot find an old yes waiting for it */
export async function pruneGrants(
  prisma: Pick<Database, "modulePackage" | "moduleGrant">,
  slug: string,
): Promise<void> {
  const row = await prisma.modulePackage.findUnique({ where: { slug }, include: { grants: true } });
  if (!row) return;
  const stale = row.grants.filter((grant) => !grantHolds(row, grant));
  if (stale.length === 0) return;
  await prisma.moduleGrant.deleteMany({
    where: { packageId: row.id, permission: { in: stale.map((grant) => grant.permission) } },
  });
}
