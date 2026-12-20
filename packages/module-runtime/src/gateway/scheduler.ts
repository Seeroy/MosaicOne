import { ENTITY_REF_TYPE, utcToLocal } from "@mosaic/sdk";
import { z } from "zod";
import type { SchedulerSink } from "../ctx/options.ts";
import { PermissionDenied } from "../permission-denied.ts";
import { type GatewayContext, type Handler, method } from "./method.ts";
import { AutomationKey, Key, UserId } from "./params.ts";

function schedulerOf({ grants, services }: GatewayContext): SchedulerSink {
  if (!grants.permissions.scheduler) {
    throw new PermissionDenied(`${grants.slug} has no permissions.scheduler`);
  }
  if (!services.schedules) {
    throw new PermissionDenied(`${grants.slug}: the scheduler is not available in this process`);
  }
  return services.schedules;
}

export const SCHEDULER_HANDLERS = {
  "scheduler.at": method(
    z.object({
      userId: UserId,
      key: Key,
      at: z.string(),
      timeZone: z.string(),
      rrule: z.string().optional(),
      title: z.string().min(1).max(300),
      body: z.string().max(2000).optional(),
      urgent: z.boolean().optional(),
      // only a pointer at a thing of a module: the types the core treats specially cannot be written this way
      ref: z
        .object({
          type: z.string().max(120).regex(ENTITY_REF_TYPE),
          id: z.string().min(1).max(200),
        })
        .optional(),
    }),
    async (gateway, request) => {
      const scheduler = schedulerOf(gateway);
      if (request.urgent && !gateway.grants.permissions.notifyUrgent) {
        throw new PermissionDenied(`${gateway.grants.slug} has no permissions.notifyUrgent`);
      }
      return (await scheduler.schedule(`mod:${gateway.grants.slug}`, request)).toISOString();
    },
  ),
  "scheduler.cancel": method(z.object({ userId: UserId, key: Key }), (gateway, { userId, key }) =>
    schedulerOf(gateway).cancel(`mod:${gateway.grants.slug}`, userId, key),
  ),
  "scheduler.run": method(
    z.object({ userId: UserId, key: Key, automation: AutomationKey, at: z.iso.datetime() }),
    async (gateway, { userId, key, automation, at }) => {
      const when = new Date(at);
      await schedulerOf(gateway).schedule(`run:${gateway.grants.slug}`, {
        userId,
        key: `${automation}:${key}`,
        at: utcToLocal(when, "UTC"),
        timeZone: "UTC",
        firstFire: when,
        title: automation,
      });
    },
  ),
  "scheduler.cancelRun": method(
    z.object({ userId: UserId, key: Key, automation: AutomationKey }),
    (gateway, { userId, key, automation }) =>
      schedulerOf(gateway).cancel(`run:${gateway.grants.slug}`, userId, `${automation}:${key}`),
  ),
  "scheduler.status": method(
    z.object({ userId: UserId, keys: z.array(Key).max(200) }),
    (gateway, { userId, keys }) =>
      schedulerOf(gateway).status(`mod:${gateway.grants.slug}`, userId, keys),
  ),
  "scheduler.occurrences": method(
    z.object({
      at: z.string(),
      timeZone: z.string(),
      rrule: z.string().max(300).optional(),
      from: z.iso.datetime(),
      to: z.iso.datetime(),
    }),
    (gateway, request) => schedulerOf(gateway).occurrences(request),
  ),
} satisfies Record<string, Handler>;
