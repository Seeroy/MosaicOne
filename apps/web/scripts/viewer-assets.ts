import { cp, mkdir, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// the artifact viewers load these by address: pdf.js its worker and data, the Mermaid sandbox its library as text
const packageDir = (name: string): string =>
  dirname(fileURLToPath(import.meta.resolve(`${name}/package.json`)));

const target = fileURLToPath(new URL("../public/vendor", import.meta.url));
const pdf = packageDir("pdfjs-dist");

await rm(target, { recursive: true, force: true });
await mkdir(join(target, "pdfjs"), { recursive: true });
await cp(join(pdf, "legacy/build/pdf.worker.min.mjs"), join(target, "pdfjs/pdf.worker.min.mjs"));
for (const folder of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  await cp(join(pdf, folder), join(target, "pdfjs", folder), { recursive: true });
}
await cp(join(packageDir("mermaid"), "dist/mermaid.min.js"), join(target, "mermaid.min.js"));
