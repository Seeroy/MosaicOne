import { describePermissions, manifestOf, type ModulePackages } from "@mosaic/module-runtime";

export type PackageRow = NonNullable<Awaited<ReturnType<ModulePackages["find"]>>>;

/** What the audit entry shows about a package: enough to see what changed, nothing secret */
export const snapshot = (row: {
  version: string;
  trust: string;
  status?: string;
  signature: string;
  publisherKey: string | null;
  permissions: string[];
}): Record<string, unknown> => ({
  version: row.version,
  trust: row.trust,
  ...(row.status !== undefined && { status: row.status }),
  signature: row.signature,
  publisher: row.publisherKey?.slice(0, 16) ?? null,
  permissions: row.permissions,
});

export const permissionIds = (manifest: ReturnType<typeof manifestOf>): string[] =>
  describePermissions(manifest.permissions, manifest.shares).map((grant) =>
    grant.elevated ? `${grant.id} (elevated)` : grant.id,
  );

export const snapshotOf = (row: PackageRow): Record<string, unknown> =>
  snapshot({ ...row, permissions: permissionIds(manifestOf(row)) });
