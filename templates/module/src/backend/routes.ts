import { type HttpRoute, invalidRequest, NOT_FOUND } from "@mosaic/sdk";
import { z } from "zod";
import type { ItemsStore } from "./items-store.ts";
import { Id, Title } from "./schemas.ts";

const Body = z.object({ title: Title });

/** What the screen of the package asks for; the core adds the session and the audit */
export function itemRoutes(store: ItemsStore): HttpRoute[] {
  return [
    {
      method: "GET",
      path: "/items",
      handler: async ({ userId }) => ({ status: 200, body: { items: await store.list(userId) } }),
    },
    {
      method: "POST",
      path: "/items",
      handler: async ({ userId, body }) => {
        const parsed = Body.safeParse(body);
        if (!parsed.success) return invalidRequest(parsed.error);
        return { status: 201, body: await store.add(userId, parsed.data.title) };
      },
    },
    {
      method: "DELETE",
      path: "/item",
      handler: async ({ userId, query }) => {
        const id = Id.safeParse(query["id"]);
        if (!id.success) return invalidRequest(id.error);
        return (await store.remove(userId, id.data))
          ? { status: 200, body: { removed: true } }
          : NOT_FOUND;
      },
    },
    {
      method: "POST",
      path: "/item/restore",
      handler: async ({ userId, query }) => {
        const id = Id.safeParse(query["id"]);
        if (!id.success) return invalidRequest(id.error);
        return (await store.restore(userId, id.data))
          ? { status: 200, body: { restored: true } }
          : NOT_FOUND;
      },
    },
  ];
}
