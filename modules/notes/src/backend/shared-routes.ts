import { type HttpRoute, invalidRequest, NOT_FOUND } from "@mosaic/sdk";
import { z } from "zod";
import { Id } from "./schemas.ts";
import type { SharedNotes } from "./shared-notes.ts";

const Title = z.string().trim().min(1).max(200);
const Edit = z
  .object({ title: Title.optional(), body: z.string().max(50_000).optional() })
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to change" });
const Query = z.object({ id: Id });

/** What others shared with the person at the screen; a screen is an entry that may open and write it */
export function sharedRoutes(shared: SharedNotes): HttpRoute[] {
  return [
    {
      method: "GET",
      path: "/shared",
      handler: async (request) => ({
        status: 200,
        body: { notes: await shared.list(request.userId) },
      }),
    },
    {
      method: "GET",
      path: "/shared/note",
      handler: async (request) => {
        const query = Query.safeParse(request.query);
        if (!query.success) return invalidRequest(query.error);
        const found = await shared.get(request.userId, query.data.id);
        return found ? { status: 200, body: found } : NOT_FOUND;
      },
    },
    {
      method: "PATCH",
      path: "/shared/note",
      handler: async (request) => {
        const query = Query.safeParse(request.query);
        const body = Edit.safeParse(request.body);
        if (!query.success) return invalidRequest(query.error);
        if (!body.success) return invalidRequest(body.error);
        const changed = await shared.change(request.userId, query.data.id, body.data);
        return changed ? { status: 200, body: changed } : NOT_FOUND;
      },
    },
  ];
}
