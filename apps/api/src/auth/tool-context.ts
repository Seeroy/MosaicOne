import { type Database, RequestContext } from "@mosaic/core";
import type { ToolCallContext } from "@mosaic/module-runtime";

/** who the tools and views of a request run for */
export async function currentToolContext(prisma: Database): Promise<ToolCallContext> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: RequestContext.userId() } });
  return { userId: user.id, locale: user.language, timeZone: user.timezone };
}
