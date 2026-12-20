import type { Database } from "@mosaic/core";
import type { Owner } from "./owner.ts";
import { type CalendarSettings, CalendarSettingsSchema } from "./schemas.ts";

export async function getSettings(prisma: Database): Promise<CalendarSettings> {
  const row = await prisma.calendarSetting.findFirst();
  const parsed = CalendarSettingsSchema.safeParse(row?.data ?? {});
  // a stored shape the code no longer reads falls back to the defaults instead of breaking the screen
  return parsed.success ? parsed.data : CalendarSettingsSchema.parse({});
}

export async function putSettings(
  prisma: Database,
  owner: Owner,
  settings: CalendarSettings,
): Promise<CalendarSettings> {
  await prisma.calendarSetting.upsert({
    where: { userId: owner.userId },
    create: { userId: owner.userId, data: settings },
    update: { data: settings },
  });
  return settings;
}
