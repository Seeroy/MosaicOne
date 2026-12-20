import { MAX_ARTIFACT_BYTES } from "@mosaic/artifacts";
import { redact } from "@mosaic/core";
import {
  describePermissions,
  isConfigurable,
  isOfficial,
  manifestOf,
  OWNER_GRANTS,
  type OwnerGrantState,
  type PackageReview,
  type SettingsReader,
  PERMISSION_IDS,
} from "@mosaic/module-runtime";
import { z } from "zod";
import type { ModulePackage } from "@mosaic/db";

// packages share the artifact limit, base64 is a third bigger
const MAX_BASE64_CHARS = Math.ceil((MAX_ARTIFACT_BYTES * 4) / 3) + 8;

const Localized = z.object({ ru: z.string(), en: z.string() });

export const PermissionSchema = z.object({
  /** the permission kind, translated by the interface */
  id: z.enum(PERMISSION_IDS),
  /** hosts, scopes, roles or event names the permission covers */
  items: z.array(z.string()),
  /** the consent screen marks it "elevated risk" */
  elevated: z.boolean(),
  /** tokens a day for `ai`, null for every other kind */
  limit: z.number().int().nullable(),
});

export const GrantIdSchema = z.enum(OWNER_GRANTS);

const GrantSchema = z.object({
  id: GrantIdSchema,
  /** the addresses the key of an AI provider may be sent to; empty for other rights */
  hosts: z.array(z.string()),
  /** when the owner allowed it; null: not allowed */
  grantedAt: z.date().nullable(),
});

export const ModulePackageViewSchema = z
  .object({
    id: z.uuid(),
    moduleId: z.string(),
    slug: z.string(),
    name: Localized,
    description: Localized,
    version: z.string(),
    author: z.string(),
    license: z.string(),
    tile: z.object({ color: z.string(), icon: z.string() }),
    trust: z.enum(["builtin", "trusted", "isolated"]),
    status: z.enum(["installed", "active", "disabled", "error"]),
    /** what the last activation failed with, with keys and tokens removed; null when it did not fail */
    lastError: z.string().nullable(),
    /** Ed25519 check made at install: signed, unsigned or invalid (the content does not match) */
    signature: z.enum(["signed", "unsigned", "invalid"]),
    /** sha256 of the publisher's public key; the same publisher always shows the same value */
    publisherKey: z.string().nullable(),
    /** signed by the author of the hub */
    official: z.boolean(),
    permissions: z.array(PermissionSchema),
    /** rights an isolated package declares that work only while the owner allows them; empty for the others */
    grants: z.array(GrantSchema),
    /** it has settings or secrets for the owner to fill in */
    configurable: z.boolean(),
    /** other modules it needs: module id to version range */
    dependencies: z.record(z.string(), z.string()),
    installedAt: z.date(),
    updatedAt: z.date(),
  })
  .meta({ id: "ModulePackage" });

export const ModulePackageListSchema = z
  .object({ packages: z.array(ModulePackageViewSchema) })
  .meta({ id: "ModulePackageList" });

export const InstallModuleBodySchema = z
  .object({
    /** the .mosaicmod archive, base64 */
    archiveBase64: z.string().min(1).max(MAX_BASE64_CHARS),
    /** the owner agreed to install an unsigned, badly signed or re-published package */
    confirmUnsigned: z.boolean().default(false),
    /** the owner saw the rights an update adds, see the review of the file */
    confirmPermissions: z.boolean().default(false),
  })
  .meta({ id: "InstallModulePackage" });

export const ReviewModuleBodySchema = InstallModuleBodySchema.pick({ archiveBase64: true }).meta({
  id: "ReviewModulePackage",
});

export const ReviewedPermissionSchema = PermissionSchema.extend({
  /** not asked for by the installed version, or asking for more than it did */
  added: z.boolean(),
});

export const ModulePackageReviewSchema = z
  .object({
    moduleId: z.string(),
    name: Localized,
    version: z.string(),
    description: Localized,
    /** sha256 of the file, the identity of this exact build */
    sha256: z.string(),
    /** null when the file would be a first install */
    installedVersion: z.string().nullable(),
    /** the level the package gets by installing: the installed one, or isolated for a new one */
    trust: z.enum(["builtin", "trusted", "isolated"]),
    signature: z.enum(["signed", "unsigned", "invalid"]),
    publisherKey: z.string().nullable(),
    official: z.boolean(),
    /** why the install is refused without `confirmUnsigned`; null when it needs none */
    signatureConcern: z.enum(["unsigned", "bad_signature", "publisher_changed"]).nullable(),
    /** `engines.mosaic` of the package accepts this hub; the install is refused otherwise */
    coreFits: z.boolean(),
    engine: z.string(),
    /** the modules it needs, optional ones included, held against the installed versions */
    requires: z.array(
      z.object({
        moduleId: z.string(),
        range: z.string(),
        optional: z.boolean(),
        installedVersion: z.string().nullable(),
        satisfied: z.boolean(),
      }),
    ),
    permissions: z.array(ReviewedPermissionSchema),
    removed: z.array(PermissionSchema),
    /** the package carries React screens, which run in the owner's browser session */
    ownScreens: z.boolean(),
  })
  .meta({ id: "ModulePackageReview" });

export const TrustModuleBodySchema = z
  .object({ confirmUnsigned: z.boolean().default(false) })
  .meta({ id: "TrustModulePackage" });

export const TrustModuleResultSchema = ModulePackageViewSchema.extend({
  /** done: it is trusted now; telegram: the bot asked the owner, the package changes once they confirm there */
  confirmation: z.enum(["done", "telegram"]),
}).meta({ id: "TrustModuleResult" });

export const SlugSchema = z.string().regex(/^[a-z][a-z0-9-]{1,30}$/);

export function toReviewView(review: PackageReview): z.output<typeof ModulePackageReviewSchema> {
  const { manifest, signature, concern, ...rest } = review;
  return {
    ...rest,
    moduleId: manifest.id,
    name: manifest.name,
    description: manifest.description,
    version: manifest.version,
    engine: manifest.engines.mosaic,
    signature: signature.status,
    publisherKey: signature.publisherKey,
    official: isOfficial(signature),
    signatureConcern: concern,
  };
}

export function toPackageView(
  row: ModulePackage,
  grants: OwnerGrantState[],
  reader: SettingsReader,
): z.output<typeof ModulePackageViewSchema> {
  const manifest = manifestOf(row);
  return {
    id: row.id,
    moduleId: row.moduleId,
    slug: row.slug,
    name: manifest.name,
    description: manifest.description,
    version: row.version,
    author: manifest.author.name,
    license: manifest.license,
    tile: manifest.tile,
    trust: row.trust,
    status: row.status,
    // what broke an installation is the business of whoever looks after it
    lastError: row.lastError === null || !reader.administrator ? null : redact(row.lastError),
    signature: row.signature,
    publisherKey: row.publisherKey,
    official: isOfficial({ status: row.signature, publisherKey: row.publisherKey }),
    permissions: describePermissions(manifest.permissions, manifest.shares),
    grants,
    configurable: isConfigurable(manifest, reader),
    dependencies: manifest.dependencies,
    installedAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
