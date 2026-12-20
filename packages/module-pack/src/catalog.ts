import { z } from "zod";

// the file a catalog of packages is read from: built in its repository, read by every hub

const Localized = z.object({ ru: z.string().min(1), en: z.string().min(1) });
const Lines = z.object({ ru: z.array(z.string().min(1)), en: z.array(z.string().min(1)) });
const Version = z.string().regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/);

export const CATALOG_SCHEMA_VERSION = 1;

export const CatalogReleaseSchema = z.object({
  version: Version,
  date: z.iso.date(),
  notes: Lines,
});

export const CatalogModuleSchema = z.object({
  moduleId: z.string().min(1),
  slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/),
  name: Localized,
  description: Localized,
  version: Version,
  author: z.string().min(1),
  license: z.string().min(1),
  tile: z.object({ color: z.string().min(1), icon: z.string().min(1) }),
  /** `engines.mosaic` of the manifest */
  engine: z.string().min(1),
  dependencies: z.record(z.string(), z.string()),
  /** beside the index, so a catalog cannot send a hub anywhere else */
  file: z.string().regex(/^packages\/[a-z0-9][a-z0-9.-]*\.mosaicmod$/),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  size: z.number().int().positive(),
  /** where the sources are read */
  source: z.url({ protocol: /^https$/ }).nullable(),
  /** newest first */
  changelog: z.array(CatalogReleaseSchema),
});

export const CatalogIndexSchema = z.object({
  schemaVersion: z.literal(CATALOG_SCHEMA_VERSION),
  generatedAt: z.iso.datetime(),
  modules: z.array(CatalogModuleSchema),
  /** pulled from the catalog: a hub that has one of them warns about it */
  blocked: z.array(z.object({ moduleId: z.string().min(1), reason: Localized })),
});

export type CatalogRelease = z.output<typeof CatalogReleaseSchema>;
export type CatalogModule = z.output<typeof CatalogModuleSchema>;
export type CatalogIndex = z.output<typeof CatalogIndexSchema>;
