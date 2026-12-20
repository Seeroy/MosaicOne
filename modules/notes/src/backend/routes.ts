import { type HttpRoute, invalidRequest, NOT_FOUND } from "@mosaic/sdk";
import type { NotesStore } from "./notes-store.ts";
import { CreateInput, Id, ListQuery, PatchBody } from "./schemas.ts";

const idOf = (query: Record<string, string>) => Id.safeParse(query["id"]);

export function noteRoutes(store: NotesStore): HttpRoute[] {
  // the screen calls these; ids travel in the query because the module router matches exact paths
  return [
    {
      method: "GET",
      path: "/notes",
      handler: async (request) => {
        const query = ListQuery.safeParse(request.query);
        if (!query.success) return invalidRequest(query.error);
        const notes = await store.list(request.userId, {
          query: query.data.q,
          archived: query.data.archived === "true",
          preview: true,
          limit: 200,
        });
        return { status: 200, body: { notes } };
      },
    },
    {
      method: "GET",
      path: "/note",
      handler: async (request) => {
        const id = idOf(request.query);
        if (!id.success) return invalidRequest(id.error);
        const note = await store.get(request.userId, id.data);
        return note ? { status: 200, body: note } : NOT_FOUND;
      },
    },
    {
      method: "GET",
      path: "/note/attachments",
      handler: async (request) => {
        const id = idOf(request.query);
        if (!id.success) return invalidRequest(id.error);
        return {
          status: 200,
          body: { attachments: await store.attachments(request.userId, id.data) },
        };
      },
    },
    {
      method: "POST",
      path: "/notes",
      records: "notes.create",
      handler: async (request) => {
        const body = CreateInput.safeParse(request.body);
        if (!body.success) return invalidRequest(body.error);
        return { status: 201, body: await store.create(request.userId, body.data) };
      },
    },
    {
      method: "PATCH",
      path: "/note",
      handler: async (request) => {
        const id = idOf(request.query);
        const body = PatchBody.safeParse(request.body);
        if (!id.success) return invalidRequest(id.error);
        if (!body.success) return invalidRequest(body.error);
        const { archived, ...changes } = body.data;
        let note =
          Object.keys(changes).length > 0
            ? await store.update(request.userId, id.data, changes)
            : await store.get(request.userId, id.data);
        if (note && archived !== undefined)
          note = await store.setArchived(request.userId, id.data, archived);
        return note ? { status: 200, body: note } : NOT_FOUND;
      },
    },
    {
      method: "DELETE",
      path: "/note",
      handler: async (request) => {
        const id = idOf(request.query);
        if (!id.success) return invalidRequest(id.error);
        return (await store.remove(request.userId, id.data))
          ? { status: 200, body: { deleted: true } }
          : NOT_FOUND;
      },
    },
  ];
}
