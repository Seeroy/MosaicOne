// usage: bun run pack <id> [--sign <private-key.pem>]  (modules/<id>, local external/<id>, or template)
//        bun run pack keygen <private-key.pem>          (writes a publisher key, prints the public one)
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { packModule } from "./pack.ts";
import { generatePublisherKey, keyFingerprint } from "./signature.ts";

const root = new URL("../../../", import.meta.url).pathname;
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { sign: { type: "string" } },
});
const [id, keyFile] = positionals;
if (!id) {
  console.error("usage: bun run pack <id> [--sign <key.pem>] | keygen <key.pem>");
  process.exit(1);
}

if (id === "keygen") {
  if (!keyFile) {
    console.error("usage: bun run pack keygen <key.pem>");
    process.exit(1);
  }
  const { privateKeyPem, publicKey } = generatePublisherKey();
  // `wx`: a key written over another one cannot be brought back
  await writeFile(keyFile, privateKeyPem, { mode: 0o600, flag: "wx" });
  console.log(
    `private key written to ${keyFile}, keep it secret\npublic key ${publicKey}\nfingerprint ${keyFingerprint(publicKey)}`,
  );
  process.exit(0);
}

const hasManifest = (dir: string): boolean => Bun.file(join(dir, "mosaic-module.json")).size > 0;

const candidates = [join(root, "modules", id), join(root, "external", id)];
if (id === "template" || id === "_template") candidates.push(join(root, "templates/module"));
const dir = candidates.find(hasManifest);
if (dir === undefined) {
  console.error(`No package ${id} in modules/, external/, or templates/module`);
  process.exit(1);
}

const signingKeyPem = values.sign === undefined ? undefined : await Bun.file(values.sign).text();
const out = join(root, "dist", "modules");
await mkdir(out, { recursive: true });
const result = await packModule(dir, signingKeyPem === undefined ? {} : { signingKeyPem });
const path = join(out, `${result.manifest.slug}-${result.manifest.version}.mosaicmod`);
await Bun.write(path, result.archive);
console.log(
  `${path}\n  ${result.archive.byteLength} bytes, sha256 ${result.sha256}${signingKeyPem === undefined ? "" : ", signed"}\n  ${result.files.join(", ")}`,
);
for (const warning of result.warnings) console.warn(`  warning: ${warning}`);
