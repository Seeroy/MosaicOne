import { loadHelp } from "@mosaic/agent";

/** The section of `get_help` about writing modules */
export const STUDIO_HELP = loadHelp("studio", new URL("../", import.meta.url));
