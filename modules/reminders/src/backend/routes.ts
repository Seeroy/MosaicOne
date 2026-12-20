import { type HttpRoute, invalidRequest, NOT_FOUND } from "@mosaic/sdk";
import { BodyCreate, BodyPatch, Id } from "./schemas.ts";
import { NotFound, type Reminders } from "./service.ts";

const idOf = (query: Record<string, string>) => Id.safeParse(query["id"]);

export function reminderRoutes(reminders: Reminders): HttpRoute[] {
  return [
    {
      method: "GET",
      path: "/reminders",
      handler: async (request) => ({
        status: 200,
        body: { reminders: await reminders.listAll(request.userId) },
      }),
    },
    {
      method: "POST",
      path: "/reminders",
      records: "reminders.create",
      handler: async (request) => {
        const body = BodyCreate.safeParse(request.body);
        if (!body.success) return invalidRequest(body.error);
        const { row } = await reminders.make(request.userId, body.data);
        return { status: 201, body: { id: row.id } };
      },
    },
    {
      method: "PATCH",
      path: "/reminder",
      handler: async (request) => {
        const id = idOf(request.query);
        const body = BodyPatch.safeParse(request.body);
        if (!id.success) return invalidRequest(id.error);
        if (!body.success) return invalidRequest(body.error);
        const { snoozeMinutes, done, ...changes } = body.data;
        try {
          if (done === true) await reminders.done(request.userId, id.data);
          else if (done === false) await reminders.reopen(request.userId, id.data);
          else if (snoozeMinutes !== undefined)
            await reminders.snooze(request.userId, id.data, snoozeMinutes);
          else await reminders.edit(request.userId, id.data, changes);
        } catch (error: unknown) {
          if (error instanceof NotFound) return NOT_FOUND;
          throw error;
        }
        return { status: 200, body: { id: id.data } };
      },
    },
    {
      method: "DELETE",
      path: "/reminder",
      handler: async (request) => {
        const id = idOf(request.query);
        if (!id.success) return invalidRequest(id.error);
        return (await reminders.drop(request.userId, id.data))
          ? { status: 200, body: { deleted: true } }
          : NOT_FOUND;
      },
    },
  ];
}
