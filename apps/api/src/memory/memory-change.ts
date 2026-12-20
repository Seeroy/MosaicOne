import { MemoryPathSchema } from "@mosaic/agent";
import type { MemoryFolder } from "@mosaic/artifacts";
import type { Database } from "@mosaic/core";
import { z } from "zod";
import type { MemoryChangeSchema } from "./memory.schemas.ts";

export type MemoryChangeView = z.output<typeof MemoryChangeSchema>;

const Input = z.object({ path: MemoryPathSchema, content: z.string().optional() });
const Output = z.object({ previousVersionId: z.string().nullable(), versionId: z.string() });

/** a stored output is either what the tool returned or the JSON the model read */
const asObject = (output: unknown): unknown => {
  if (typeof output !== "string") return output;
  try {
    return JSON.parse(output);
  } catch {
    return null;
  }
};

/** What one call of a memory tool changed, null when it is no such call or changed nothing */
export async function memoryChange(
  prisma: Database,
  memory: MemoryFolder,
  toolCallId: string,
): Promise<MemoryChangeView | null> {
  const call = await prisma.toolCall.findFirst({
    where: { id: toolCallId, name: { in: ["memory_create", "memory_write", "memory_delete"] } },
    select: { name: true, status: true, input: true, output: true },
  });
  const input = Input.safeParse(call?.input).data;
  if (!call || !input) return null;
  const file = await memory.read(input.path);
  const exists = file !== null;
  if (call.status === "ok" || call.status === "undone") {
    const made = Output.safeParse(asObject(call.output)).data;
    if (!made) return null;
    const after = await memory.pastText(input.path, made.versionId);
    if (after === null) return null;
    const before =
      made.previousVersionId === null
        ? ""
        : ((await memory.pastText(input.path, made.previousVersionId)) ?? "");
    return { path: input.path, state: "done", before, after, exists };
  }
  if (call.status === "error") return null;
  const after = call.name === "memory_delete" ? "" : (input.content ?? "");
  return { path: input.path, state: "proposed", before: file?.content ?? "", after, exists };
}
