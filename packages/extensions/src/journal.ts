/** The calls of the extension tools, read from the same records as every other call of the agent */
import type { Database } from "@mosaic/core";
import type { ToolCall } from "@mosaic/db";

const LIMIT = 50;
const INPUT_CHARS = 200;

export interface ExtensionCall {
  id: string;
  tool: string;
  status: ToolCall["status"];
  input: string;
  error: string | null;
  createdAt: Date;
}

export async function extensionCalls(prisma: Database): Promise<ExtensionCall[]> {
  const rows = await prisma.toolCall.findMany({
    where: {
      OR: [
        { name: { startsWith: "mcp_" } },
        { name: { startsWith: "skill_" } },
        { name: { startsWith: "extensions_" } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: LIMIT,
  });
  return rows.map((row) => ({
    id: row.id,
    tool: row.name,
    status: row.status,
    input: JSON.stringify(row.input).slice(0, INPUT_CHARS),
    error: row.error,
    createdAt: row.createdAt,
  }));
}
