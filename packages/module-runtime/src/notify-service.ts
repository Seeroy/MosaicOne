import type { Database } from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import { asOwner } from "./as-owner.ts";
import type { CoreServices } from "./gateway-services.ts";

const MAX_HOLD_MS = 12 * 60 * 60 * 1000;

const asJson = (value: unknown): Prisma.InputJsonValue => JSON.parse(JSON.stringify(value));

export function notifyService(prisma: Database): CoreServices["notify"] {
  return {
    send: (slug, request) =>
      asOwner(request.userId, async () => {
        const source = `mod:${slug}`;
        const data = {
          title: request.title,
          body: request.body ?? "",
          ref: request.ref ?? Prisma.JsonNull,
          actions: request.actions ? asJson(request.actions) : Prisma.JsonNull,
          critical: request.urgent ?? false,
        };
        if (request.key === undefined) {
          await prisma.notification.create({
            data: { userId: request.userId, source, ...data },
          });
          return;
        }
        // the same row comes back as new: unread, not delivered, and young enough to be sent
        await prisma.notification.upsert({
          where: {
            userId_source_dedupeKey: { userId: request.userId, source, dedupeKey: request.key },
          },
          create: { userId: request.userId, source, dedupeKey: request.key, ...data },
          update: {
            ...data,
            createdAt: new Date(),
            deliveredAt: null,
            readAt: null,
            attempts: 0,
          },
        });
      }),
    hold: (slug, userId, until) =>
      asOwner(userId, async () => {
        const source = `mod:${slug}`;
        if (until === null) {
          await prisma.notificationHold.deleteMany({ where: { userId, source } });
          return;
        }
        const latest = new Date(Date.now() + MAX_HOLD_MS);
        const kept = until > latest ? latest : until;
        await prisma.notificationHold.upsert({
          where: { userId_source: { userId, source } },
          create: { userId, source, until: kept },
          update: { until: kept },
        });
      }),
  };
}
