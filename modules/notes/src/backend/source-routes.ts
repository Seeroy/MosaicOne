import { type HttpRoute, invalidRequest, type ModuleCtx, parseRefType } from "@mosaic/sdk";
import { Id } from "./schemas.ts";
import type { NoteSources } from "./source-store.ts";

/** The way back to the record a note was written for; null while its module shows no such thing */
export function sourceRoutes(ctx: Pick<ModuleCtx, "modules">, sources: NoteSources): HttpRoute[] {
  return [
    {
      method: "GET",
      path: "/note/source",
      handler: async (request) => {
        const id = Id.safeParse(request.query["id"]);
        if (!id.success) return invalidRequest(id.error);
        const source = await sources.of(request.userId, id.data);
        const parsed = source && parseRefType(source.type);
        const path = source && parsed ? await ctx.modules.link({ ...parsed, id: source.id }) : null;
        return {
          status: 200,
          body: { source: source && path !== null ? { label: source.label, path } : null },
        };
      },
    },
  ];
}
