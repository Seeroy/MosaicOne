// usage: bun run module install <file.mosaicmod>
//        bun run module remove <slug> [--delete-data]
import { parseArgs } from "node:util";
import { createPrismaClient } from "@mosaic/db";
import { Pool } from "pg";
import {
  createInstallRequest,
  publishInstallRequest,
  publishModuleChange,
  uninstallPackage,
} from "../src/index.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    "delete-data": { type: "boolean", default: false },
  },
});

const need = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set, run bun run setup`);
  return value;
};

const databaseUrl = need("DATABASE_URL");
const redisUrl = need("REDIS_URL");
const prisma = createPrismaClient(databaseUrl);
const admin = new Pool({ connectionString: databaseUrl });

try {
  const [command, target] = positionals;
  if (command === "install" && target) {
    const archive = new Uint8Array(await Bun.file(target).arrayBuffer());
    const administrator = await prisma.user.findFirst({
      where: { role: "administrator", blockedAt: null },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    if (!administrator) throw new Error("The hub has no administrator yet, finish the setup first");
    // a shell on the server is not the administrator's word: the package waits for their yes (ADR-0083)
    const request = await createInstallRequest(prisma, {
      userId: administrator.id,
      source: "cli",
      archive,
    });
    await publishInstallRequest(redisUrl, request.id);
    console.log(
      `${request.moduleId}@${request.version} waits for the administrator: Telegram or Settings, Modules, until ${request.expiresAt.toISOString()}`,
    );
  } else if (command === "remove" && target) {
    await publishModuleChange(redisUrl, { slug: target, action: "remove" });
    await uninstallPackage(
      { prisma, admin, dataDir: need("MODULES_DATA_DIR"), secret: need("SECRETS_ENCRYPTION_KEY") },
      target,
      { deleteData: values["delete-data"] },
    );
    console.log(`removed ${target}${values["delete-data"] ? " with its data" : ", data kept"}`);
  } else {
    console.error("usage: bun run module install <file.mosaicmod> | remove <slug> [--delete-data]");
    process.exitCode = 1;
  }
} finally {
  await admin.end();
  await prisma.$disconnect();
}
