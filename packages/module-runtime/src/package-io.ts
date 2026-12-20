import { createHash } from "node:crypto";
import { checkSignature, type SignatureCheck } from "@mosaic/module-pack/signature";
import { type Manifest, ManifestSchema, moduleErrorTexts } from "@mosaic/sdk";
import { unzipSync } from "fflate";

export interface ModulePackageContents {
  manifest: Manifest;
  files: Record<string, Uint8Array>;
  /** sha256 of the archive bytes, the identity of this exact build */
  sha256: string;
  /** migrations sorted by name, `0001_init.sql` first */
  migrations: Array<{ name: string; sql: string; sha256: string }>;
  /** the Ed25519 check of `signature.json`; a package without one is `unsigned`, never rejected here */
  signature: SignatureCheck;
}

const MIGRATION_NAME = /^migrations\/(\d{4}_[a-z0-9_]+\.sql)$/;
const MAX_UNPACKED_BYTES = 64 * 1024 * 1024;
const MAX_ENTRIES = 5000;

const sha256 = (data: Uint8Array | string): string =>
  createHash("sha256").update(data).digest("hex");

/** limits are checked on declared sizes before a byte is unpacked, and fflate never writes past them */
function unpack(archive: Uint8Array): Record<string, Uint8Array> {
  let entries = 0;
  let total = 0;
  return unzipSync(archive, {
    filter: (file) => {
      entries += 1;
      // a stored entry is copied at its packed size, whatever it declares
      total += Math.max(file.size, file.originalSize);
      if (entries > MAX_ENTRIES) throw new Error(`Package holds more than ${MAX_ENTRIES} entries`);
      if (total > MAX_UNPACKED_BYTES)
        throw new Error(`Package unpacks past the limit of ${MAX_UNPACKED_BYTES} bytes`);
      // ordinary zip tools add folder entries, and writing one to disk as a file fails
      return !file.name.endsWith("/");
    },
  });
}

function localeOf(files: Record<string, Uint8Array>, locale: string): unknown {
  const raw = files[`locales/${locale}.json`];
  if (!raw) return {};
  try {
    return JSON.parse(new TextDecoder().decode(raw));
  } catch (error: unknown) {
    throw new Error(`locales/${locale}.json is not valid JSON`, { cause: error });
  }
}

/** Validates an archive before anything is written to disk or the database */
export function readPackage(archive: Uint8Array): ModulePackageContents {
  const files = unpack(archive);
  for (const path of Object.keys(files)) {
    // a zip entry named ../x would escape the staging directory
    if (path.startsWith("/") || path.split("/").includes("..")) {
      throw new Error(`Package entry ${path} escapes the package directory`);
    }
  }

  const rawManifest = files["mosaic-module.json"];
  if (!rawManifest) throw new Error("Package has no mosaic-module.json");
  const manifest = ManifestSchema.parse(JSON.parse(new TextDecoder().decode(rawManifest)));
  if (!files[manifest.backend.entry])
    throw new Error(`Backend entry ${manifest.backend.entry} is missing`);
  if (manifest.frontend?.entry !== undefined && !files[manifest.frontend.entry]) {
    throw new Error(`Frontend entry ${manifest.frontend.entry} is missing`);
  }
  // a declared code with no words would reach the owner as a bare code
  const { missing } = moduleErrorTexts(manifest.errors, {
    ru: localeOf(files, "ru"),
    en: localeOf(files, "en"),
  });
  if (missing.length > 0) throw new Error(`Error codes without words: ${missing.join("; ")}`);

  const migrations = Object.entries(files)
    .flatMap(([path, data]) => {
      const name = MIGRATION_NAME.exec(path)?.[1];
      if (!name) return [];
      const sql = new TextDecoder().decode(data);
      return [{ name, sql, sha256: sha256(sql) }];
    })
    .toSorted((a, b) => a.name.localeCompare(b.name));

  return { manifest, files, sha256: sha256(archive), migrations, signature: checkSignature(files) };
}
