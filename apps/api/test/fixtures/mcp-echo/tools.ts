// the tools of the little MCP server of the tests, served over stdio and over HTTP
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const text = (value: string) => ({ content: [{ type: "text" as const, text: value }] });

export function echoServer(): McpServer {
  const server = new McpServer({ name: "acme-echo", version: "1.0.0" });
  server.registerTool(
    "echo",
    {
      description: "Says the text back",
      inputSchema: { text: z.string() },
      annotations: { readOnlyHint: true },
    },
    ({ text: said }) => text(`echo: ${said}`),
  );
  server.registerTool(
    "environment",
    { description: "The environment of the process", annotations: { readOnlyHint: true } },
    () =>
      text(
        JSON.stringify({
          names: Object.keys(process.env).toSorted(),
          home: process.env["HOME"],
          token: process.env["ECHO_TOKEN"],
        }),
      ),
  );
  server.registerTool(
    "note",
    { description: "Keeps a note", inputSchema: { text: z.string() } },
    ({ text: said }) => text(`kept: ${said}`),
  );
  server.registerTool(
    "wipe",
    { description: "Removes every note", annotations: { destructiveHint: true } },
    () => text("wiped"),
  );
  return server;
}
