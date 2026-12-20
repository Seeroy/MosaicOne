import { z } from "zod";
import { ToolCallViewSchema, ToolPreviewSchema } from "./agent.schemas.ts";
import type { ToolCall } from "@mosaic/db";
import { cardGroup } from "@mosaic/agent";

type Shown = Pick<
  ToolCall,
  "id" | "runId" | "step" | "name" | "title" | "kind" | "status" | "reversible" | "undoUntil"
> & { preview: unknown };

export const toolCallView = (row: Shown): z.output<typeof ToolCallViewSchema> => {
  const preview = ToolPreviewSchema.safeParse(row.preview);
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    kind: ToolCallViewSchema.shape.kind.catch("write").parse(row.kind),
    status: row.status,
    preview: preview.success ? preview.data : null,
    reversible: row.reversible,
    undoUntil: row.undoUntil,
    group: cardGroup(row),
  };
};
