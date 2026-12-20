import { type HttpRoute, invalidRequest, NOT_FOUND } from "@mosaic/sdk";
import { z } from "zod";
import { Id } from "./schemas.ts";
import type { SharedLists } from "./shared-lists.ts";

const Query = z.object({ id: Id, status: z.enum(["open", "done", "all"]).default("all") });

/** What others shared with the person at the screen; a screen is an entry that may open it */
export function sharedRoutes(shared: SharedLists): HttpRoute[] {
  return [
    {
      method: "GET",
      path: "/shared",
      handler: async (request) => ({
        status: 200,
        body: { lists: await shared.lists(request.userId) },
      }),
    },
    {
      method: "GET",
      path: "/shared/list",
      handler: async (request) => {
        const query = Query.safeParse(request.query);
        if (!query.success) return invalidRequest(query.error);
        const found = await shared.tasks(request.userId, query.data.id, {
          status: query.data.status,
        });
        return found ? { status: 200, body: found } : NOT_FOUND;
      },
    },
  ];
}
