import { z } from "zod";
import { PermissionDenied } from "../permission-denied.ts";
import { type Handler, method } from "./method.ts";
import { JsonObjectSchema, Key, Ref, UserId } from "./params.ts";

export const NotifyActionSchema = z.union([
  z.strictObject({
    label: z.string().min(1).max(40),
    tool: z.string().min(1).max(80),
    input: z.record(z.string(), z.json()).optional(),
  }),
  z.strictObject({
    label: z.string().min(1).max(40),
    navigate: z
      .string()
      .regex(/^\/(?!\/)/)
      .max(300),
  }),
]);

export const NOTIFY_HANDLERS = {
  "notify.send": method(
    z.object({
      userId: UserId,
      title: z.string().min(1).max(300),
      body: z.string().max(2000).optional(),
      ref: Ref.optional(),
      key: Key.optional(),
      actions: z.array(NotifyActionSchema).max(4).optional(),
      urgent: z.boolean().optional(),
    }),
    async ({ grants, services }, request) => {
      if (!grants.permissions.notify)
        throw new PermissionDenied(`${grants.slug} has no permissions.notify`);
      if (request.urgent && !grants.permissions.notifyUrgent)
        throw new PermissionDenied(`${grants.slug} has no permissions.notifyUrgent`);
      for (const action of request.actions ?? [])
        if ("tool" in action && !action.tool.startsWith(`${grants.slug}.`))
          throw new PermissionDenied(`a button of ${grants.slug} runs only its own tools`);
      await services.notify.send(grants.slug, request);
    },
  ),
  // reads one switch of the owner's own schedule, so it needs no permission
  "brief.scheduled": method(
    z.object({ userId: UserId, edition: z.enum(["morning", "evening"]) }),
    ({ services }, { userId, edition }) => services.brief.scheduled(userId, edition),
  ),
  "notify.hold": method(
    z.object({ userId: UserId, until: z.iso.datetime().nullable() }),
    async ({ grants, services }, { userId, until }) => {
      if (!grants.permissions.notifyUrgent)
        throw new PermissionDenied(`${grants.slug} has no permissions.notifyUrgent`);
      await services.notify.hold(grants.slug, userId, until === null ? null : new Date(until));
    },
  ),
  // a draft is only a proposal the owner decides on, so it needs no permission
  "drafts.create": method(
    z.object({ userId: UserId, entity: Key, payload: JsonObjectSchema }),
    ({ grants, services }, request) => services.drafts.create(grants.slug, request),
  ),
  "drafts.get": method(
    z.object({ userId: UserId, id: z.uuid() }),
    ({ grants, services }, { userId, id }) => services.drafts.get(grants.slug, userId, id),
  ),
  "drafts.discard": method(
    z.object({ userId: UserId, id: z.uuid() }),
    ({ grants, services }, { userId, id }) => services.drafts.discard(grants.slug, userId, id),
  ),
  "audit.note": method(
    z.object({
      userId: UserId,
      action: z.string().min(1).max(100),
      details: JsonObjectSchema.optional(),
    }),
    async ({ grants, services }, { userId, action, details }) => {
      await services.audit.note(grants.slug, grants.id, { userId, action, details });
    },
  ),
  // every module may log: it needs no permission, only a bound on the size
  "log.write": method(
    z.object({
      level: z.enum(["info", "warn", "error"]),
      message: z.string().transform((text) => text.slice(0, 2000)),
      fields: JsonObjectSchema.optional(),
    }),
    async ({ grants, services }, entry) => {
      services.log.write(grants.slug, entry);
    },
  ),
} satisfies Record<string, Handler>;
