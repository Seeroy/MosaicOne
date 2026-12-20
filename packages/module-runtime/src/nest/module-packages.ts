import { type Database } from "@mosaic/core";
import { type Manifest, ManifestSchema } from "@mosaic/sdk";
import { type OnApplicationShutdown } from "@nestjs/common";
import { Pool } from "pg";
import { InstallError } from "../install-error.ts";
import {
  type InstalledModule,
  type InstallDeps,
  type InstallOptions,
  installPackage,
  readOrRefuse,
  type Requirement,
  requirementsOf,
  type SignatureConcern,
  signatureConcern,
  type Trust,
  uninstallPackage,
} from "../installer.ts";
import type { ModuleManager } from "../manager.ts";
import type { ModulePackageContents } from "../package-io.ts";
import { grantHolds, grantScope, type OwnerGrant, requestedGrants } from "../owner-grants.ts";
import { type ManifestReview, reviewPermissions } from "../permissions.ts";
import { publishModuleChange } from "./module-changes.ts";

type PackageRow = Awaited<ReturnType<Database["modulePackage"]["findUniqueOrThrow"]>>;

export interface OwnerGrantState {
  id: OwnerGrant;
  /** the addresses the key of a provider may be sent to; empty for other grants */
  hosts: string[];
  /** null: not allowed */
  grantedAt: Date | null;
}

export interface PackageReview extends ManifestReview {
  manifest: Manifest;
  installedVersion: string | null;
  sha256: string;
  /** the level the package gets by this install: the installed one, or isolated */
  trust: Trust;
  signature: ModulePackageContents["signature"];
  concern: SignatureConcern | null;
  coreFits: boolean;
  requires: Requirement[];
}

export interface ModulePackagesOptions {
  dataDir: string;
  databaseUrl: string;
  redisUrl: string;
  secret: string;
}

const SETTLE_TIMEOUT_MS = 10_000;
const SETTLE_POLL_MS = 150;

/** every change reaches api and worker over Redis */
export class ModulePackages implements OnApplicationShutdown {
  private pool: Pool | undefined;

  constructor(
    private readonly prisma: Database,
    private readonly manager: ModuleManager,
    private readonly options: ModulePackagesOptions,
  ) {}

  private deps(): InstallDeps {
    this.pool ??= new Pool({ connectionString: this.options.databaseUrl, max: 2 });
    return {
      prisma: this.prisma,
      admin: this.pool,
      dataDir: this.options.dataDir,
      secret: this.options.secret,
    };
  }

  async list(): Promise<PackageRow[]> {
    return this.prisma.modulePackage.findMany({ orderBy: { slug: "asc" } });
  }

  async find(slug: string): Promise<PackageRow | null> {
    return this.prisma.modulePackage.findUnique({ where: { slug } });
  }

  /** The rights an isolated package asks the owner for, and which of them it holds now */
  async grants(row: PackageRow): Promise<OwnerGrantState[]> {
    const requested = requestedGrants(row.trust, manifestOf(row));
    if (requested.length === 0) return [];
    const stored = await this.prisma.moduleGrant.findMany({ where: { packageId: row.id } });
    return requested.map((permission) => {
      const found = stored.find((grant) => grant.permission === permission);
      const holds = found !== undefined && grantHolds(row, found);
      return {
        id: permission,
        hosts: grantScope(manifestOf(row), permission),
        grantedAt: holds ? found.grantedAt : null,
      };
    });
  }

  /** The owner's yes to a right the package declares; it counts from the very next call, nothing restarts */
  async grant(slug: string, permission: OwnerGrant): Promise<PackageRow> {
    const row = await this.require(slug);
    const manifest = manifestOf(row);
    if (!requestedGrants(row.trust, manifest).includes(permission)) {
      throw new InstallError(
        "not_grantable",
        `${row.moduleId} does not ask for ${permission}, or needs no grant`,
      );
    }
    const covers = {
      publisherKey: row.publisherKey,
      hosts: grantScope(manifest, permission),
    };
    await this.prisma.moduleGrant.upsert({
      where: { packageId_permission: { packageId: row.id, permission } },
      create: { packageId: row.id, permission, ...covers },
      update: { ...covers, grantedAt: new Date() },
    });
    return row;
  }

  /** Taken back at once; false when there was nothing to take */
  async revoke(slug: string, permission: OwnerGrant): Promise<{ row: PackageRow; held: boolean }> {
    const row = await this.require(slug);
    const removed = await this.prisma.moduleGrant.deleteMany({
      where: { packageId: row.id, permission },
    });
    return { row, held: removed.count > 0 };
  }

  /** What installing a file would change, read before anything is written */
  async review(archive: Uint8Array): Promise<PackageReview> {
    const contents = readOrRefuse(archive);
    const { manifest, sha256, signature } = contents;
    const row = await this.prisma.modulePackage.findUnique({ where: { moduleId: manifest.id } });
    return {
      manifest,
      sha256,
      signature,
      installedVersion: row?.version ?? null,
      trust: row?.trust ?? "isolated",
      concern: signatureConcern(contents, row, "keep"),
      ...(await requirementsOf(this.prisma, manifest)),
      ...reviewPermissions(manifest, row ? manifestOf(row) : undefined),
    };
  }

  /** Installs a new package as isolated, or updates an installed one at its current tier */
  async install(
    archive: Uint8Array,
    options: InstallOptions,
    trust: Trust | "keep" = "keep",
  ): Promise<{ row: PackageRow; installed: InstalledModule }> {
    const installed = await installPackage(this.deps(), archive, trust, options);
    const slug = installed.manifest.slug;
    await publishModuleChange(this.options.redisUrl, { slug, action: "activate" });
    return { row: await this.settled(slug), installed };
  }

  async setEnabled(slug: string, enabled: boolean): Promise<PackageRow> {
    const row = await this.require(slug);
    if (enabled) {
      await this.prisma.modulePackage.update({
        where: { slug },
        data: { status: "installed", lastError: null },
      });
      await publishModuleChange(this.options.redisUrl, { slug, action: "activate" });
      return this.settled(slug);
    }
    await this.prisma.modulePackage.update({
      where: { slug },
      data: { status: "disabled", lastError: null },
    });
    await this.manager.deactivate(slug);
    await publishModuleChange(this.options.redisUrl, { slug, action: "deactivate" });
    return { ...row, status: "disabled", lastError: null };
  }

  /** The package as it is, or the reason it cannot be promoted */
  async checkPromotion(slug: string, options: InstallOptions): Promise<PackageRow> {
    const row = await this.require(slug);
    if (row.trust !== "isolated") {
      throw new InstallError("trust_fixed", `${row.moduleId} is already ${row.trust}`);
    }
    if (row.signature !== "signed" && !options.confirmUnsigned) {
      throw new InstallError(
        row.signature === "invalid" ? "bad_signature" : "unsigned",
        `${row.moduleId} has no valid signature`,
      );
    }
    return row;
  }

  /** the backend then runs inside api and worker, so the owner has to confirm an unvouched package */
  async promote(slug: string, options: InstallOptions): Promise<PackageRow> {
    const row = await this.checkPromotion(slug, options);
    await this.prisma.modulePackage.update({ where: { slug }, data: { trust: "trusted" } });
    if (row.status === "disabled") return { ...row, trust: "trusted" };
    await publishModuleChange(this.options.redisUrl, { slug, action: "activate" });
    return this.settled(slug);
  }

  /** Removes the package and its files; the schema `mod_<slug>` goes only with `deleteData` */
  async remove(slug: string, options: { deleteData: boolean }): Promise<PackageRow> {
    const row = await this.require(slug);
    const dependents = (await this.list())
      .filter((other) => Object.hasOwn(manifestOf(other).dependencies, row.moduleId))
      .map((other) => other.moduleId);
    if (dependents.length > 0) {
      throw new InstallError(
        "has_dependents",
        `${dependents.join(", ")} depend on ${row.moduleId}`,
        {
          subjects: dependents,
        },
      );
    }
    await this.manager.deactivate(slug);
    await publishModuleChange(this.options.redisUrl, { slug, action: "remove" });
    await uninstallPackage(this.deps(), slug, options);
    return row;
  }

  private async require(slug: string): Promise<PackageRow> {
    const row = await this.find(slug);
    if (!row) throw new InstallError("not_found", `No package ${slug}`);
    return row;
  }

  /** Activation happens in api and worker after the message; wait for its outcome, and for this process to have it */
  private async settled(slug: string): Promise<PackageRow> {
    const deadline = Date.now() + SETTLE_TIMEOUT_MS;
    for (;;) {
      const row = await this.require(slug);
      const pending =
        row.status === "installed" || (row.status === "active" && !this.manager.instance(slug));
      if (!pending || Date.now() > deadline) return row;
      await Bun.sleep(SETTLE_POLL_MS);
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool?.end();
  }
}

export const manifestOf = (row: Pick<PackageRow, "manifest">): Manifest =>
  ManifestSchema.parse(row.manifest);
