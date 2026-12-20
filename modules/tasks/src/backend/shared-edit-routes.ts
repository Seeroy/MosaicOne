import { type HttpRoute, invalidRequest, NOT_FOUND } from "@mosaic/sdk";
import { ListNotEditable, type SharedEditing } from "./shared-edit.ts";
import {
  SharedAddBody,
  SharedListQuery,
  SharedPatchBody,
  SharedTarget,
} from "./shared-edit-schemas.ts";

/** a list that stopped being editable is gone for the screen, as a list that never was shared */
async function orGone<T extends { status: number; body: unknown }>(
  work: () => Promise<T>,
): Promise<T | typeof NOT_FOUND> {
  try {
    return await work();
  } catch (error: unknown) {
    if (error instanceof ListNotEditable) return NOT_FOUND;
    throw error;
  }
}

/** Changes inside a list somebody shared to edit; a read grant is refused by the core with SHARE_READ_ONLY */
export function sharedEditRoutes(editing: SharedEditing): HttpRoute[] {
  return [
    {
      method: "POST",
      path: "/shared/task",
      handler: async (request) => {
        const list = SharedListQuery.safeParse(request.query);
        const body = SharedAddBody.safeParse(request.body);
        if (!list.success) return invalidRequest(list.error);
        if (!body.success) return invalidRequest(body.error);
        return orGone(async () => ({
          status: 201,
          body: await editing.add(request.userId, list.data.list, body.data),
        }));
      },
    },
    {
      method: "PATCH",
      path: "/shared/task",
      handler: async (request) => {
        const target = SharedTarget.safeParse(request.query);
        const body = SharedPatchBody.safeParse(request.body);
        if (!target.success) return invalidRequest(target.error);
        if (!body.success) return invalidRequest(body.error);
        return orGone(async () => {
          const task = await editing.patch(
            request.userId,
            target.data.list,
            target.data.id,
            body.data,
            request.timeZone,
          );
          return task ? { status: 200, body: task } : NOT_FOUND;
        });
      },
    },
    {
      method: "DELETE",
      path: "/shared/task",
      handler: async (request) => {
        const target = SharedTarget.safeParse(request.query);
        if (!target.success) return invalidRequest(target.error);
        return orGone(async () =>
          (await editing.remove(request.userId, target.data.list, target.data.id))
            ? { status: 200, body: { deleted: true } }
            : NOT_FOUND,
        );
      },
    },
  ];
}
