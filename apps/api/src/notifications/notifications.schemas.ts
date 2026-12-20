import { z } from "zod";
import { ModuleDraftViewSchema } from "../drafts/drafts.schemas.ts";

const NotificationViewSchema = z
  .object({
    id: z.uuid(),
    /** "core" or "mod:<slug>": which module the owner can open for details */
    source: z.string(),
    title: z.string(),
    body: z.string(),
    read: z.boolean(),
    createdAt: z.date(),
    /** the in-app screen of what the notification is about, when a module shows one */
    link: z.string().optional(),
    /** the buttons under it; one without `navigate` runs a tool of a module, see `runNotificationAction` */
    actions: z
      .array(
        z.object({
          index: z.number().int().nonnegative(),
          label: z.string(),
          navigate: z.string().optional(),
        }),
      )
      .optional(),
  })
  .meta({ id: "Notification" });

export const PressedSchema = z
  .object({
    /** `unchanged`: the tool only read and found nothing to do */
    outcome: z.enum(["done", "confirm", "unchanged"]),
    /** the card to confirm, or the record "Undo" takes back; null when the tool only read */
    draft: ModuleDraftViewSchema.nullable(),
  })
  .meta({ id: "NotificationActionResult" });

export const NotificationListSchema = z
  .object({
    notifications: z.array(NotificationViewSchema),
    unread: z.number().int().nonnegative(),
  })
  .meta({ id: "NotificationList" });

export const MarkedSchema = z
  .object({ marked: z.number().int().nonnegative() })
  .meta({ id: "NotificationsMarked" });

export const RemovedSchema = z
  .object({ removed: z.number().int().nonnegative() })
  .meta({ id: "NotificationsRemoved" });

const Clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const SettingsSchema = z
  .object({
    quietEnabled: z.boolean(),
    quietFrom: Clock,
    quietTo: Clock,
    /** focus mode holds Telegram messages back until this moment; null when it is off */
    focusUntil: z.date().nullable(),
  })
  .meta({ id: "NotificationSettings" });

export const SettingsBodySchema = SettingsSchema.omit({ focusUntil: true }).meta({
  id: "NotificationSettingsBody",
});

export const FocusBodySchema = z
  .object({
    /** how long to hold Telegram messages back; null ends focus mode */
    minutes: z
      .number()
      .int()
      .min(1)
      .max(24 * 60)
      .nullable(),
  })
  .meta({ id: "NotificationFocus" });
