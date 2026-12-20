import { z } from "zod";
import { AI_PERMISSION_ROLES } from "./ai-call.ts";

export const PermissionsSchema = z
  // strict: a mistyped right would be dropped and only show up later as a refusal
  .strictObject({
    network: z.array(z.string()).default([]),
    web: z.boolean().default(false),
    secrets: z.array(z.string()).default([]),
    oauth: z.array(z.string()).default([]),
    /** secrets the module writes itself, per owner, through `ctx.vault` */
    vault: z.boolean().default(false),
    /** files the owner sends in a chat where the module's tools run, an isolated module also needs the owner's grant */
    attachments: z.boolean().default(false),
    ai: z
      .object({
        roles: z.array(z.enum(AI_PERMISSION_ROLES)),
        dailyTokens: z.number().int().positive(),
      })
      .optional(),
    /** contributes AI providers; an isolated module also needs the owner's grant (ADR-0039) */
    aiProvider: z.boolean().default(false),
    /** notifications at a time, with repeats, delivered by the core */
    scheduler: z.boolean().default(false),
    /** writes to the owner's artifact library, an isolated module also needs the owner's grant */
    artifacts: z.boolean().default(false),
    notify: z.boolean().default(false),
    /** notifications and schedules that ignore quiet hours and holds, and holding back everyone else's */
    notifyUrgent: z.boolean().default(false),
    events: z.object({ subscribe: z.array(z.string()).default([]) }).prefault({}),
    modules: z.object({ call: z.array(z.string()).default([]) }).prefault({}),
    telegram: z.object({ inbox: z.boolean().default(false) }).prefault({}),
    memory: z.object({ shared: z.enum(["none", "read", "write"]).default("none") }).prefault({}),
    /** `read` sees the owner's events, `write` also creates and changes its own, a layer needs neither */
    calendar: z
      .object({ read: z.boolean().default(false), write: z.boolean().default(false) })
      .prefault({}),
  })
  .prefault({});
