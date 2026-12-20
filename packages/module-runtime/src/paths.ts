import { join } from "node:path";

/** Unpacked package of one exact build; the database row says which build is active */
export const packageDir = (dataDir: string, slug: string, sha256: string): string =>
  join(dataDir, "modules", slug, sha256.slice(0, 16));

export const stagingDir = (dataDir: string, slug: string, sha256: string): string =>
  join(dataDir, "staging", `${slug}-${sha256.slice(0, 16)}`);
