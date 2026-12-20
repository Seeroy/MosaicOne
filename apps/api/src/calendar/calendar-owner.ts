import type { Owner } from "@mosaic/calendar";
import { type Database, RequestContext } from "@mosaic/core";

export async function calendarOwner(prisma: Database): Promise<Owner> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: RequestContext.userId() },
    select: { id: true, timezone: true, language: true },
  });
  return { userId: user.id, timeZone: user.timezone, language: user.language };
}
