import type { Route } from "next";

// a browser reads a backslash as a slash and drops tabs and line breaks, either turns a path into another origin
const REWRITTEN = /[\\\t\n\r]/;

export const isAppPath = (to: string): to is Route =>
  to.startsWith("/") && !to.startsWith("//") && !REWRITTEN.test(to);
