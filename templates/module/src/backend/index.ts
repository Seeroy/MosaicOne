import { defineBackend } from "@mosaic/sdk";
import { itemExports } from "./exports.ts";
import { createItemsStore, type TemplateDb } from "./items-store.ts";
import { linkableItems } from "./linkable.ts";
import { createReminding } from "./reminding.ts";
import { itemRoutes } from "./routes.ts";
import { itemSearch } from "./search.ts";
import { createSuggesting } from "./suggesting.ts";
import { itemTools } from "./tools.ts";
import { itemViews } from "./views.ts";

export default defineBackend({
  activate(ctx) {
    const store = createItemsStore(ctx.db<TemplateDb>());
    ctx.tools.register(itemTools(store, createReminding(ctx), createSuggesting(ctx)));
    ctx.views.register(itemViews(store));
    ctx.search.register(itemSearch(store));
    ctx.links.register(linkableItems(store));
    ctx.exports.register(itemExports(store));
    ctx.http.routes(itemRoutes(store));
  },
});
