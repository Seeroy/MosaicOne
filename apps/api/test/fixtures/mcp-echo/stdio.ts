import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { echoServer } from "./tools.ts";

await echoServer().connect(new StdioServerTransport());
