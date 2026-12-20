import type { ExportHandler } from "@mosaic/sdk";
import { z } from "zod";
import type { ItemsStore } from "./items-store.ts";
import { Title } from "./schemas.ts";

const AddArgs = z.object({ title: Title });

/** What other modules may call, with an entry of `exports` and a dependency in their manifest */
export function itemExports(store: ItemsStore): Record<string, ExportHandler> {
  return {
    add: async (args, { userId }) => ({
      id: (await store.add(userId, AddArgs.parse(args).title)).id,
    }),
  };
}
