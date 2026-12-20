import { loadHelp } from "@mosaic/agent";

/** The calendar's section for `get_help`: the same files a module has, at the root of the package */
export const CALENDAR_HELP = loadHelp("calendar", new URL("../", import.meta.url));
