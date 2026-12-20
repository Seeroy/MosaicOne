import { type Database, runAsSystem } from "@mosaic/core";
import { utcToLocal, schedule } from "@mosaic/scheduler";
import type { SnoozePreset } from "@mosaic/telegram";
import type { OwnerSettings } from "../auth/owner-settings.ts";
import { formatUntil, tomorrowMorning } from "./chat-time.ts";

const SNOOZE_MINUTES = { "15m": 15, "1h": 60 } as const;

/** a one-off scheduler row, so it survives restarts; the owner picked the time, so quiet hours do not hold it */
export async function snoozeNotification(
  prisma: Database,
  owner: OwnerSettings,
  notificationId: string,
  preset: SnoozePreset,
): Promise<{ until: string } | null> {
  // the id is only a pointer: it counts when it belongs to the sender
  const notification = await runAsSystem(() =>
    prisma.notification.findFirst({ where: { id: notificationId, userId: owner.id } }),
  );
  if (!notification) return null;
  const now = new Date();
  const until =
    preset === "tomorrow"
      ? tomorrowMorning(now, owner.timezone)
      : utcToLocal(new Date(now.getTime() + SNOOZE_MINUTES[preset] * 60_000), owner.timezone);
  const fireAt = await schedule(prisma, {
    userId: owner.id,
    source: "core",
    key: `snooze:${notification.id}`,
    urgent: true,
    at: until,
    timeZone: owner.timezone,
    title: notification.title,
    body: notification.body,
    ...(notification.ref !== null && { ref: notification.ref }),
  });
  return { until: formatUntil(fireAt, now, owner) };
}
