/** The extensions in the export and in the deletion of the owner's data (spec 11.7); no keys leave the hub */
import { readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { redactSecrets } from "@mosaic/agent";
import type { Database } from "@mosaic/core";
import { ServerFieldSchema } from "./fields.ts";
import { filesOfSkill, secretsOfSkill, sourceOfSkill } from "./skills.ts";

const json = (value: unknown): Uint8Array =>
  new TextEncoder().encode(JSON.stringify(value, null, 2));

// a key may have been typed into an address or an argument by hand
const withoutQuery = (address: string): string => {
  const url = new URL(address);
  return `${url.origin}${url.pathname}`;
};

/** The files of the archive: the settings of the servers and the skills, and the skills' own files */
export async function exportExtensions(
  prisma: Database,
  dataDir: string,
): Promise<Record<string, Uint8Array>> {
  const servers = await prisma.mcpServer.findMany({ orderBy: { createdAt: "asc" } });
  const skills = await prisma.agentSkill.findMany({ orderBy: { name: "asc" } });
  const files: Record<string, Uint8Array> = {
    "extensions/servers.json": json(
      servers.map((server) => ({
        title: server.title,
        transport: server.transport,
        url: server.url === null ? null : withoutQuery(server.url),
        command: server.command,
        args: server.args.map((arg) => redactSecrets(arg)),
        registryName: server.registryName,
        version: server.version,
        enabled: server.enabled,
        askBeforeWrite: server.askBeforeWrite,
        // the names of what was filled in, never the values
        fields: ServerFieldSchema.array()
          .parse(server.fields)
          .map(({ name, target }) => ({ name, target })),
        createdAt: server.createdAt,
      })),
    ),
    "extensions/skills.json": json(
      skills.map((skill) => ({
        name: skill.name,
        description: skill.description,
        license: skill.license,
        source: sourceOfSkill(skill),
        enabled: skill.enabled,
        keys: secretsOfSkill(skill).map((secret) => secret.name),
        createdAt: skill.createdAt,
      })),
    ),
  };
  for (const skill of skills) {
    const folder = join(dataDir, "extensions", "skills", skill.userId, skill.name);
    for (const { path } of filesOfSkill(skill)) {
      const content = await readFile(join(folder, path)).catch(() => null);
      if (content) files[`extensions/skills/${skill.name}/${path}`] = content;
    }
  }
  return files;
}

/** Removes the folders of an owner whose rows are deleted; says how many skills and servers had one */
export async function discardExtensionFiles(dataDir: string, userId: string): Promise<number> {
  let removed = 0;
  for (const kind of ["skills", "mcp"]) {
    const folder = join(dataDir, "extensions", kind, userId);
    removed += (await readdir(folder).catch(() => [])).length;
    await rm(folder, { recursive: true, force: true });
  }
  return removed;
}
