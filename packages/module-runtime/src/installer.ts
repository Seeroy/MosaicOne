import { removeModuleLimits, removeModuleLinks } from "@mosaic/agent";
import { mkdir, readdir, rename, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { type Database, endShares, runAsSystem, type SharingStore } from "@mosaic/core";
import type { ModuleSignature } from "@mosaic/db";
import { type Manifest, ManifestSchema } from "@mosaic/sdk";
import type { Pool } from "pg";
import { z } from "zod";
import { CORE_VERSION } from "./core-version.ts";
import { InstallError, type InstallFailure } from "./install-error.ts";
import { pruneGrants } from "./owner-grants.ts";
import { followShares } from "./share-updates.ts";
import { dropSchema, provisionSchema, runMigrations } from "./module-db.ts";
import { type ModulePackageContents, readPackage } from "./package-io.ts";
import { widenedPermissions } from "./permissions.ts";
import { packageDir, stagingDir } from "./paths.ts";

export type Trust = "builtin" | "trusted" | "isolated";

export interface InstallDeps {
  prisma: SharingStore &
    Pick<
      Database,
      | "modulePackage"
      | "moduleGrant"
      | "moduleKv"
      | "moduleSetting"
      | "moduleSecret"
      | "moduleUserSetting"
      | "moduleUserSecret"
      | "moduleVault"
      | "moduleAttachment"
      | "moduleDraft"
      | "spendingLimit"
      | "recordLink"
    >;
  /** a role that may create roles and schemas: the core's own database user */
  admin: Pool;
  dataDir: string;
  /** derives module role passwords */
  secret: string;
}

export interface InstallOptions {
  /** the owner saw that the package is unsigned, wrongly signed or signed by a new key, and wants it anyway */
  confirmUnsigned?: boolean;
  /** the owner saw the rights an update adds and wants them */
  confirmPermissions?: boolean;
}

export interface InstalledModule {
  /** what the row said before this install, null for a first install */
  previous: {
    version: string;
    trust: Trust;
    signature: ModuleSignature;
    manifest: Manifest;
  } | null;
  manifest: Manifest;
  sha256: string;
  dir: string;
  appliedMigrations: string[];
}

export interface Requirement {
  moduleId: string;
  range: string;
  /** an optional one never blocks the install, it only has to come first when both are being installed */
  optional: boolean;
  /** null when the module is not installed */
  installedVersion: string | null;
  satisfied: boolean;
}

const fitsCore = (manifest: Manifest): boolean =>
  Bun.semver.satisfies(CORE_VERSION, manifest.engines.mosaic);

/** What a build needs from the hub, held against what is installed now */
export async function requirementsOf(
  prisma: InstallDeps["prisma"],
  manifest: Manifest,
): Promise<{ coreFits: boolean; requires: Requirement[] }> {
  const wanted = [
    ...Object.entries(manifest.dependencies).map((entry) => ({ entry, optional: false })),
    ...Object.entries(manifest.optionalDependencies).map((entry) => ({ entry, optional: true })),
  ];
  const requires: Requirement[] = [];
  for (const { entry, optional } of wanted) {
    const [moduleId, range] = entry;
    const row = await prisma.modulePackage.findUnique({ where: { moduleId } });
    requires.push({
      moduleId,
      range,
      optional,
      installedVersion: row?.version ?? null,
      satisfied: row !== null && Bun.semver.satisfies(row.version, range),
    });
  }
  return { coreFits: fitsCore(manifest), requires };
}

async function assertDependencies(deps: InstallDeps, manifest: Manifest): Promise<void> {
  if (!fitsCore(manifest)) {
    throw new InstallError(
      "incompatible",
      `${manifest.id} needs mosaic ${manifest.engines.mosaic}, this is ${CORE_VERSION}`,
    );
  }
  const { requires } = await requirementsOf(deps.prisma, manifest);
  const missing = requires.find((need) => !need.optional && !need.satisfied);
  if (missing) {
    throw new InstallError(
      "incompatible",
      `${manifest.id} needs ${missing.moduleId} ${missing.range}, which is not installed`,
    );
  }
}

/** why a build needs the owner's yes before it is installed over what is there */
export type SignatureConcern = Extract<
  InstallFailure,
  "unsigned" | "bad_signature" | "publisher_changed"
>;

export function signatureConcern(
  contents: ModulePackageContents,
  installed: { signature: ModuleSignature; publisherKey: string | null; trust: Trust } | null,
  requested: Trust | "keep",
): SignatureConcern | null {
  // asked for by name only: a file that merely carries the id of a built-in module is not from the image
  if (requested === "builtin") return null;
  const { status, publisherKey } = contents.signature;
  const sameSigner = status === "signed" && publisherKey === installed?.publisherKey;
  if (installed?.signature === "signed" && !sameSigner) return "publisher_changed";
  if (status === "invalid") return "bad_signature";
  if (status === "unsigned") return "unsigned";
  // the update would run inside the hub, so any key but the one already there needs the owner's yes
  if (requested === "keep" && installed && installed.trust !== "isolated" && !sameSigner) {
    return "publisher_changed";
  }
  return null;
}

const REFUSALS = {
  unsigned: (id) => `${id} is not signed`,
  bad_signature: (id) => `The signature of ${id} does not match its content`,
  publisher_changed: (id) => `${id} was signed by another publisher than the installed build`,
} as const satisfies Record<SignatureConcern, (id: string) => string>;

/** built-ins come from the image, the rest need a valid signature or the owner's yes */
function assertSignature(
  contents: ModulePackageContents,
  installed: Parameters<typeof signatureConcern>[1],
  requested: Trust | "keep",
  options: InstallOptions,
): void {
  if (options.confirmUnsigned) return;
  const concern = signatureConcern(contents, installed, requested);
  if (concern) throw new InstallError(concern, REFUSALS[concern](contents.manifest.id));
}

export function readOrRefuse(archive: Uint8Array): ModulePackageContents {
  try {
    return readPackage(archive);
  } catch (error: unknown) {
    const message =
      error instanceof z.ZodError
        ? z.prettifyError(error)
        : error instanceof Error
          ? error.message
          : String(error);
    throw new InstallError("invalid", message, { cause: error });
  }
}

/** built-ins change with the image; an update from a file gains rights only with the owner's yes */
function assertPermissions(
  manifest: Manifest,
  installed: { manifest: unknown } | null,
  requested: Trust | "keep",
  options: InstallOptions,
): void {
  if (requested === "builtin" || !installed || options.confirmPermissions) return;
  const added = widenedPermissions(manifest, ManifestSchema.parse(installed.manifest));
  if (added.length === 0) return;
  throw new InstallError(
    "permissions_widened",
    `${manifest.id} asks for more: ${added.join(", ")}`,
    {
      subjects: added,
    },
  );
}

/** The slug names the schema: a second module under it would run its migrations inside the data of the first */
async function assertSlugFree(deps: InstallDeps, manifest: Manifest): Promise<void> {
  const holder = await deps.prisma.modulePackage.findUnique({ where: { slug: manifest.slug } });
  if (holder && holder.moduleId !== manifest.id) {
    throw new InstallError("invalid", `The slug ${manifest.slug} belongs to ${holder.moduleId}`);
  }
}

async function unpack(contents: ModulePackageContents, target: string): Promise<void> {
  for (const [path, data] of Object.entries(contents.files)) {
    const file = join(target, path);
    await mkdir(dirname(file), { recursive: true });
    await Bun.write(file, data);
  }
}

/** the folder is named by archive hash, so a failed install leaves the running version untouched */
export async function installPackage(
  deps: InstallDeps,
  archive: Uint8Array,
  requested: Trust | "keep",
  options: InstallOptions = {},
): Promise<InstalledModule> {
  const contents = readOrRefuse(archive);
  const { manifest, sha256 } = contents;
  await assertDependencies(deps, manifest);
  const previous = await deps.prisma.modulePackage.findUnique({ where: { moduleId: manifest.id } });
  // an update never changes the tier; a package that is new and not asked for a tier runs isolated
  const trust = requested === "keep" ? (previous?.trust ?? "isolated") : requested;
  assertSignature(contents, previous, requested, options);
  assertPermissions(manifest, previous, requested, options);
  // a new slug would leave the row on the old one and run the migrations somewhere else
  if (previous && previous.slug !== manifest.slug) {
    throw new InstallError("invalid", `${manifest.id} is installed as ${previous.slug}`);
  }
  await assertSlugFree(deps, manifest);

  const staging = stagingDir(deps.dataDir, manifest.slug, sha256);
  const target = packageDir(deps.dataDir, manifest.slug, sha256);
  await rm(staging, { recursive: true, force: true });
  await unpack(contents, staging);

  let appliedMigrations: string[];
  try {
    await provisionSchema(deps.admin, deps.secret, manifest.slug);
    appliedMigrations = await runMigrations(
      deps.admin,
      deps.secret,
      manifest.slug,
      contents.migrations,
      manifest.shares,
    );
  } catch (error: unknown) {
    await rm(staging, { recursive: true, force: true });
    throw new InstallError("failed", error instanceof Error ? error.message : String(error), {
      cause: error,
    });
  }

  await mkdir(dirname(target), { recursive: true });
  await rm(target, { recursive: true, force: true });
  await rename(staging, target);

  await deps.prisma.modulePackage.upsert({
    where: { moduleId: manifest.id },
    create: {
      moduleId: manifest.id,
      slug: manifest.slug,
      version: manifest.version,
      manifest,
      sha256,
      trust,
      status: "installed",
      signature: contents.signature.status,
      publisherKey: contents.signature.publisherKey,
    },
    update: {
      version: manifest.version,
      manifest,
      sha256,
      trust,
      // a switched-off module stays off across an update
      status: previous?.status === "disabled" ? "disabled" : "installed",
      signature: contents.signature.status,
      publisherKey: contents.signature.publisherKey,
      lastError: null,
    },
  });

  await pruneGrants(deps.prisma, manifest.slug);
  if (previous) await followShares(deps.prisma, ManifestSchema.parse(previous.manifest), manifest);

  // older builds stay until the new one is recorded, then go
  const siblings = await readdir(dirname(target)).catch(() => []);
  for (const name of siblings) {
    if (name !== sha256.slice(0, 16))
      await rm(join(dirname(target), name), { recursive: true, force: true });
  }
  return {
    previous: previous && {
      version: previous.version,
      trust: previous.trust,
      signature: previous.signature,
      manifest: ManifestSchema.parse(previous.manifest),
    },
    manifest,
    sha256,
    dir: target,
    appliedMigrations,
  };
}

export async function uninstallPackage(
  deps: InstallDeps,
  slug: string,
  options: { deleteData: boolean },
): Promise<void> {
  await rm(join(deps.dataDir, "modules", slug), { recursive: true, force: true });
  const { moduleId } = await deps.prisma.modulePackage.delete({ where: { slug } });
  await removeModuleLimits(deps.prisma, slug);
  if (options.deleteData) {
    await endShares(deps.prisma, { space: slug });
    await dropSchema(deps.admin, slug);
    // what the module kept through ctx goes with its schema, the sealed secrets included
    const where = { moduleSlug: slug };
    await runAsSystem(() => deps.prisma.moduleKv.deleteMany({ where }));
    await runAsSystem(() => deps.prisma.moduleDraft.deleteMany({ where }));
    await runAsSystem(() => deps.prisma.moduleVault.deleteMany({ where }));
    await runAsSystem(() => deps.prisma.moduleAttachment.deleteMany({ where }));
    await runAsSystem(() => deps.prisma.moduleUserSetting.deleteMany({ where }));
    await runAsSystem(() => deps.prisma.moduleUserSecret.deleteMany({ where }));
    await deps.prisma.moduleSetting.deleteMany({ where });
    await deps.prisma.moduleSecret.deleteMany({ where });
    await removeModuleLinks(deps.prisma, moduleId);
  }
}
