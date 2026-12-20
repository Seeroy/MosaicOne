import { loadHelp } from "@mosaic/agent";

/** The section of `get_help` about skills and MCP servers */
export const EXTENSIONS_HELP = loadHelp("extensions", new URL("../", import.meta.url));
