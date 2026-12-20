import { AgentErrors, pinToHome, SHOW_VIEW, widgetTitle } from "@mosaic/agent";
import { PrismaToolCalls } from "@mosaic/agent/tool-calls";
import { withCalendarViews } from "@mosaic/calendar";
import { AppError, CommonErrors, type Database } from "@mosaic/core";
import type { ModuleManager } from "@mosaic/module-runtime";

/** shared by the web and Telegram buttons */
export async function pinShownView(
  deps: { prisma: Database; modules: ModuleManager },
  owner: { userId: string; locale: string },
  toolCallId: string,
): ReturnType<typeof pinToHome> {
  // a foreign call is a 404 like any foreign record: the store is scoped to the owner
  const call = await new PrismaToolCalls(deps.prisma).get(toolCallId);
  if (!call) throw new AppError(CommonErrors.NOT_FOUND);
  if (call.name !== SHOW_VIEW || !call.view) throw new AppError(AgentErrors.VIEW_UNAVAILABLE);
  const views = withCalendarViews(deps.prisma, deps.modules);
  return pinToHome(deps, owner.userId, {
    view: call.view.id,
    params: call.view.params,
    title: widgetTitle(views, call.view, owner.locale),
  });
}
