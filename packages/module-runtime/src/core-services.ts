import { createEndpointGuard } from "@mosaic/ai";
import { MemoryFolder } from "@mosaic/artifacts";
import {
  type Database,
  endShares,
  liveShares,
  type RateLimiter,
  recordEvent,
  requireRight,
  SecretBox,
  takeAccountRate,
  takeGrantWrite,
  tellOwnerOfChange,
} from "@mosaic/core";
import { type Actor, defineEvent } from "@mosaic/events";
import type { JsonObject } from "@mosaic/sdk";
import { Logger } from "@nestjs/common";
import { z } from "zod";
import { asOwner } from "./as-owner.ts";
import { calendarService } from "./calendar-service.ts";
import { createVaultSink } from "./vault/vault-sink.ts";
import { jsonOf } from "./json-column.ts";
import { kvService } from "./kv-service.ts";
import { moduleAuditService } from "./module-audit-service.ts";
import { notifyService } from "./notify-service.ts";
import { createDraftsSink } from "./drafts.ts";
import type { CoreServices } from "./gateway-services.ts";

const PayloadSchema = z.record(z.string(), z.json());

/** the payload is a plain JSON object by the gateway's schema; the definition only names the type */
const emitOf = (
  prisma: Database,
  slug: string,
  event: { userId: string; type: string; version: number; payload: JsonObject },
  actor: Actor,
): Promise<void> =>
  asOwner(event.userId, async () => {
    const definition = defineEvent(event.type, event.version, PayloadSchema);
    await recordEvent(prisma, definition, event.payload, {
      userId: event.userId,
      actor,
      source: { module: slug },
    });
  });

export function createCoreServices(
  prisma: Database,
  options: { secret: string; limiter: RateLimiter },
): CoreServices {
  const box = new SecretBox(options.secret);
  const memory = new MemoryFolder(prisma);
  // modules never get the private addresses the owner may open to an AI provider
  const guard = createEndpointGuard({ allowPrivate: false, allowHttp: false });

  return {
    brief: {
      scheduled: (userId, edition) =>
        asOwner(userId, async () => {
          const on = await prisma.scheduledFire.count({
            where: {
              userId,
              source: "core",
              key: `brief.${edition}`,
              pausedAt: null,
              doneAt: null,
            },
          });
          return on > 0;
        }),
    },
    drafts: createDraftsSink(prisma),
    shares: {
      live: (userId, filter) => liveShares(prisma, userId, filter),
      end: (ownerId, { space, kind, resourceId }) =>
        endShares(prisma, { accountId: ownerId, space, kinds: [kind], resourceId }),
      takeWrite: (grantId) => takeGrantWrite(options.limiter, grantId),
      changed: (grantId, recipientId) => tellOwnerOfChange(prisma, grantId, recipientId),
      emit: (slug, event) =>
        emitOf(
          prisma,
          slug,
          { ...event, userId: event.ownerId },
          { type: "user", id: event.actorId },
        ),
    },
    outbound: (url, init) => guard.guardedFetch(url, init),
    admitOutbound: async ({ readsWeb }, userId) => {
      if (userId === undefined) return;
      // the web permission of a package is no way around the right of the account (ADR-0078)
      if (readsWeb) await requireRight(prisma, userId, "webSearch");
      await takeAccountRate({ prisma, limiter: options.limiter }, userId, "network");
    },
    kv: kvService(prisma),
    settings: {
      async stored(slug) {
        const rows = await prisma.moduleSetting.findMany({ where: { moduleSlug: slug } });
        return Object.fromEntries(rows.map((row) => [row.key, jsonOf(row.value)]));
      },
      personal: (slug, userId) =>
        asOwner(userId, async () => {
          const rows = await prisma.moduleUserSetting.findMany({ where: { moduleSlug: slug } });
          return Object.fromEntries(rows.map((row) => [row.key, jsonOf(row.value)]));
        }),
    },
    vault: createVaultSink(prisma, options.secret),
    secrets: {
      async get(slug, name) {
        const row = await prisma.moduleSecret.findUnique({
          where: { moduleSlug_name: { moduleSlug: slug, name } },
        });
        return row ? box.open(row.sealed).plain : null;
      },
      personal: (slug, userId, name) =>
        asOwner(userId, async () => {
          const row = await prisma.moduleUserSecret.findFirst({
            where: { moduleSlug: slug, name },
          });
          return row ? box.open(row.sealed).plain : null;
        }),
    },
    events: {
      emit: (slug, event) => emitOf(prisma, slug, event, { type: "system" }),
    },
    memory: {
      read: (userId, path) =>
        asOwner(userId, async () => (await memory.read(path))?.content ?? null),
      // a version after every write keeps the owner's "Undo" and history working for what a module wrote
      write: (userId, path, content, source) =>
        asOwner(userId, async () => {
          await memory.write(path, content, { source });
        }),
    },
    notify: notifyService(prisma),
    calendar: calendarService(prisma),
    log: {
      write(slug, entry) {
        // the context `mod:<slug>` is what puts the module's id on the record
        const logger = new Logger(`mod:${slug}`);
        const record = { ...entry.fields, message: entry.message };
        if (entry.level === "info") logger.log(record);
        else logger[entry.level](record);
      },
    },
    audit: moduleAuditService(prisma),
  };
}
