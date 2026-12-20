/** Fingerprints of what a card showed, so that the confirmed run does exactly that (ADR-0062) */
import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { AppError } from "@mosaic/core";
import { ExtensionErrors } from "./errors.ts";
import type { ServerPlan } from "./server-plan.ts";

const SHOWN_CHARS = 12;

export function filesDigest(files: ReadonlyMap<string, Uint8Array>): string {
  const hash = new Bun.CryptoHasher("sha256");
  for (const [path, content] of [...files].toSorted(([a], [b]) => (a < b ? -1 : 1))) {
    // the length keeps two files from reading as one with a longer name or body
    hash.update(`${path}\0${content.byteLength}\0`);
    hash.update(content);
  }
  return hash.digest("hex");
}

export async function folderDigest(folder: string): Promise<string> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const file = join(entry.parentPath, entry.name);
        return [relative(folder, file).split(sep).join("/"), await readFile(file)] as const;
      }),
  );
  return filesDigest(new Map(files));
}

/** Everything about a server that decides what is started or called, and which keys it may get */
export function planDigest(plan: ServerPlan): string {
  const told = [
    plan.transport,
    plan.url,
    plan.command,
    plan.args,
    plan.version,
    plan.fields.map((field) => [
      field.name,
      field.target,
      field.flag,
      field.template,
      field.default,
    ]),
  ];
  return new Bun.CryptoHasher("sha256").update(JSON.stringify(told)).digest("hex");
}

export const shortPin = (pin: string): string => pin.slice(0, SHOWN_CHARS);

/** Without a pin there was no card to compare with: the call ran at once at the owner's level */
export function checkPin(pin: string | undefined, actual: string): void {
  if (pin !== undefined && pin !== actual) {
    throw new AppError(ExtensionErrors.EXTENSION_CHANGED, {
      detail:
        "It changed after the card was shown, so nothing was done. Call the tool again to show a new card",
    });
  }
}
