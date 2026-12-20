import { createHash } from "node:crypto";
import { readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { MODULE_ICONS, ManifestSchema, type Manifest, moduleErrorTexts } from "@mosaic/sdk";
import { zipSync } from "fflate";
import { checkImports, confined, type Confinement, linkLibraries } from "./confine-plugin.ts";
import { checkFrontendSource, MAX_FRONTEND_BYTES, type RuleViolation } from "./frontend-rules.ts";
import { providedByHost } from "./shim-plugin.ts";
import { SIGNATURE_FILE, signFiles } from "./signature.ts";
import { packageStyles } from "./styles.ts";

export interface PackResult {
  manifest: Manifest;
  /** the .mosaicmod archive */
  archive: Uint8Array;
  /** sha256 of the archive bytes */
  sha256: string;
  files: string[];
  /** what installs but will not look as the author meant */
  warnings: string[];
}

// a warning, not a refusal: packages installed before the list must keep installing
function iconWarnings({ tile }: Manifest): string[] {
  const known: readonly string[] = MODULE_ICONS;
  if (known.includes(tile.icon)) return [];
  return [
    `tile.icon "${tile.icon}" is not an icon of the hub, it will be drawn as a cube; use one of: ${MODULE_ICONS.join(", ")}`,
  ];
}

const encode = (value: string): Uint8Array => new TextEncoder().encode(value);

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => []);
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .toSorted();
}

async function build(
  moduleDir: string,
  source: string,
  target: "bun" | "browser",
  slug: string,
  confinement: Confinement | undefined,
): Promise<Uint8Array> {
  const entry = join(moduleDir, source);
  const root = confinement?.hubRoot ?? moduleDir;
  // the host hands its own libraries to the page, so the shim answers for them before anything else
  const plugins = [
    ...(target === "browser" ? [providedByHost(root, slug)] : []),
    ...(confinement ? [confined(moduleDir, target)] : []),
  ];
  const result = await Bun.build({
    entrypoints: [entry],
    target,
    format: "esm",
    minify: true,
    jsx: { runtime: "automatic", development: false },
    plugins,
    throw: false,
  });
  const output = result.outputs[0];
  if (!result.success || !output) {
    throw new Error(`Build of ${source} failed:\n${result.logs.map(String).join("\n")}`);
  }
  return new Uint8Array(await output.arrayBuffer());
}

/** the sheet travels inside the bundle, so one address and one hash cover the screens and their look */
function withStyles(bundle: Uint8Array, css: string): Uint8Array {
  const exported = `\nconst mosaicStyles$ = ${JSON.stringify(css)};\nexport { mosaicStyles$ as styles };\n`;
  return new Uint8Array(Buffer.concat([bundle, encode(exported)]));
}

export interface PackOptions {
  signingKeyPem?: string;
  /** set for code the hub did not write; the folder must lie under a `node_modules` folder */
  confinement?: Confinement;
}

async function localeFile(moduleDir: string, locale: string): Promise<unknown> {
  const file = Bun.file(join(moduleDir, "locales", `${locale}.json`));
  return (await file.exists()) ? file.json() : {};
}

/** every code of `errors` needs its words in both languages before it may reach an owner */
async function checkErrorWords(moduleDir: string, manifest: Manifest): Promise<void> {
  const { missing } = moduleErrorTexts(manifest.errors, {
    ru: await localeFile(moduleDir, "ru"),
    en: await localeFile(moduleDir, "en"),
  });
  if (missing.length > 0)
    throw new Error(`Error codes without words:\n${missing.map((line) => `  ${line}`).join("\n")}`);
}

/** Builds backend and frontend bundles, the latter with its styles, and zips the whole package */
export async function packModule(
  moduleDir: string,
  options: PackOptions = {},
): Promise<PackResult> {
  const manifest = ManifestSchema.parse(
    await Bun.file(join(moduleDir, "mosaic-module.json")).json(),
  );
  await checkErrorWords(moduleDir, manifest);
  if (options.confinement) {
    await checkImports(moduleDir);
    await linkLibraries(moduleDir, options.confinement);
  }
  const entries: Record<string, Uint8Array> = {};

  entries["mosaic-module.json"] = encode(`${JSON.stringify(manifest, null, 2)}\n`);
  entries[manifest.backend.entry] = await build(
    moduleDir,
    "src/backend/index.ts",
    "bun",
    manifest.slug,
    options.confinement,
  );

  if (manifest.frontend?.entry !== undefined) {
    const sources = await listFiles(join(moduleDir, "src/frontend"));
    const violations: RuleViolation[] = [];
    for (const file of sources) {
      violations.push(
        ...checkFrontendSource(relative(moduleDir, file), await Bun.file(file).text()),
      );
    }
    if (violations.length > 0) {
      const lines = violations.map((item) => `  ${item.file}:${item.line} ${item.rule}`);
      throw new Error(`Frontend rules violated:\n${lines.join("\n")}`);
    }
    const bundle = await build(
      moduleDir,
      "src/frontend/index.tsx",
      "browser",
      manifest.slug,
      options.confinement,
    );
    if (bundle.byteLength > MAX_FRONTEND_BYTES) {
      throw new Error(
        `Frontend bundle is ${bundle.byteLength} bytes, the limit is ${MAX_FRONTEND_BYTES} (1 MB)`,
      );
    }
    entries[manifest.frontend.entry] = withStyles(
      bundle,
      await packageStyles(moduleDir, manifest.slug),
    );
  }

  for (const folder of ["migrations", "locales", "assets"]) {
    for (const file of await listFiles(join(moduleDir, folder))) {
      entries[relative(moduleDir, file)] = new Uint8Array(await Bun.file(file).arrayBuffer());
    }
  }
  for (const optional of [manifest.skill, manifest.faq]) {
    if (optional && (await Bun.file(join(moduleDir, optional)).exists())) {
      entries[optional] = new Uint8Array(await Bun.file(join(moduleDir, optional)).arrayBuffer());
    }
  }

  if (options.signingKeyPem !== undefined) {
    entries[SIGNATURE_FILE] = signFiles(entries, options.signingKeyPem);
  }

  // fixed mtime keeps the archive, and so its sha256, identical between builds of the same sources
  const archive = zipSync(entries, { mtime: new Date(Date.UTC(2026, 0, 1)), level: 9 });
  return {
    manifest,
    archive,
    sha256: createHash("sha256").update(archive).digest("hex"),
    files: Object.keys(entries),
    warnings: iconWarnings(manifest),
  };
}
