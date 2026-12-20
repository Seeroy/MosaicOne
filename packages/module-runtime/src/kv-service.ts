import { type Database, withStorageRoom } from "@mosaic/core";
import { asOwner } from "./as-owner.ts";
import type { CoreServices } from "./gateway-services.ts";
import { columnOf, jsonOf } from "./json-column.ts";

const sizeOf = (value: unknown): number => Buffer.byteLength(JSON.stringify(value));

export function kvService(prisma: Database): CoreServices["kv"] {
  return {
    get: (slug, userId, key) =>
      asOwner(userId, async () => {
        const row = await prisma.moduleKv.findFirst({ where: { moduleSlug: slug, key } });
        return row ? jsonOf(row.value) : null;
      }),
    set: (slug, userId, key, value) =>
      asOwner(userId, async () => {
        const before = await prisma.moduleKv.findFirst({ where: { moduleSlug: slug, key } });
        const grows = sizeOf(value) - (before ? sizeOf(before.value) : 0);
        await withStorageRoom(prisma, { userId, bytes: grows }, () =>
          prisma.moduleKv.upsert({
            where: { userId_moduleSlug_key: { userId, moduleSlug: slug, key } },
            create: { userId, moduleSlug: slug, key, value: columnOf(value) },
            update: { value: columnOf(value) },
          }),
        );
      }),
    delete: (slug, userId, key) =>
      asOwner(userId, async () => {
        const result = await prisma.moduleKv.deleteMany({ where: { moduleSlug: slug, key } });
        return result.count > 0;
      }),
    list: (slug, userId, prefix) =>
      asOwner(userId, async () => {
        const rows = await prisma.moduleKv.findMany({
          where: { moduleSlug: slug, key: { startsWith: prefix } },
          select: { key: true },
          orderBy: { key: "asc" },
          take: 1000,
        });
        return rows.map((row) => row.key);
      }),
  };
}
