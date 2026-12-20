// usage: bun run secrets:rotate, with api and worker stopped and SECRETS_ENCRYPTION_KEY_PREVIOUS set
import { createScopedClient } from "@mosaic/core";
import { Pool } from "pg";
import { rotateSecrets } from "../src/key-rotation.ts";

const need = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

const databaseUrl = need("DATABASE_URL");
const keys = {
  current: need("SECRETS_ENCRYPTION_KEY"),
  previous: need("SECRETS_ENCRYPTION_KEY_PREVIOUS"),
};
const prisma = createScopedClient(databaseUrl);
const admin = new Pool({ connectionString: databaseUrl });

try {
  const { resealed, unreadable, roles } = await rotateSecrets(prisma, admin, keys);
  console.log(`sealed ${resealed} values with the new key, updated ${roles} module roles`);
  if (unreadable.length > 0) {
    console.error(`neither key opens: ${unreadable.join(", ")}`);
    process.exitCode = 1;
  }
} finally {
  await admin.end();
  await prisma.$disconnect();
}
