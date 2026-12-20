import type { ModuleCtx } from "@mosaic/sdk";
import { z } from "zod";
import type { Reminding } from "./reminding.ts";
import { Id } from "./schemas.ts";

const SHARED_CHANGED = "tasks.shared_changed";

const Changed = z.object({
  listId: Id,
  taskId: Id,
  change: z.enum(["created", "updated", "done", "reopened", "removed"]),
});

/** An editor's change to an owner's task is settled on the owner's side: the editor never touches their reminders */
export function followSharedChanges(ctx: ModuleCtx, reminding: Reminding): void {
  ctx.events.define(SHARED_CHANGED, { version: 1, payload: Changed });
  ctx.events.on(`mosaic.tasks/${SHARED_CHANGED}`, async (event) => {
    const { taskId, change } = Changed.parse(event.payload);
    if (change === "done" || change === "removed") await reminding.finished(event.userId, taskId);
    else if (change === "reopened") await reminding.reopened(event.userId, taskId);
  });
}
