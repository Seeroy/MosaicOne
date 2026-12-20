import { type ModuleCtx, parseRefType } from "@mosaic/sdk";
import type { TaskSource } from "./task-row.ts";

/** The button back to the record a task is kept for; null while its module shows no such thing */
export type SourceLink = (
  source: TaskSource | null,
) => Promise<{ label: string; path: string } | null>;

export const sourceLinker =
  (ctx: Pick<ModuleCtx, "modules">): SourceLink =>
  async (source) => {
    const parsed = source && parseRefType(source.type);
    if (!source || !parsed) return null;
    const path = await ctx.modules.link({ ...parsed, id: source.id });
    return path === null ? null : { label: source.label, path };
  };
