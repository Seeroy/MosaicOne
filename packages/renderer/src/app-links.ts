/** A link of the answer to a screen of the hub, such as `[Buy milk](/m/tasks/<id>)` */
export interface AppLink {
  label: string;
  path: string;
}

// only what paths of the hub are made of; whitespace, quotes, a backslash or a colon never pass
const PATH_CHARS = /^\/[A-Za-z0-9\-._~/?=&%+]*$/;
// an encoded dot, slash, backslash, percent or control character in the path becomes one after a decode on the way
const ENCODED_TRICK = /%(?:2e|2f|5c|25|[01][0-9a-f]|7f)/i;
const PATH_LIMIT = 300;

/** The path when it can only open a screen of this app, never another origin; null otherwise */
export function appLinkPath(href: string): string | null {
  if (href.length > PATH_LIMIT || !PATH_CHARS.test(href) || href.startsWith("//")) return null;
  // the query only carries values, such as a memory file with its slashes encoded
  const [pathname = ""] = href.split("?");
  if (ENCODED_TRICK.test(pathname) || pathname.split("/").includes("..")) return null;
  return href;
}

const LINK = /\[([^\]\n]+)\]\(([^\s)]+)\)/g;

/** The app links of a markdown text in their order, one per path */
export function appLinksIn(markdown: string): AppLink[] {
  const links = new Map<string, AppLink>();
  for (const [, label = "", href = ""] of markdown.matchAll(LINK)) {
    const path = appLinkPath(href);
    if (path !== null && !links.has(path)) links.set(path, { label: label.trim(), path });
  }
  return [...links.values()];
}

/** App links reduced to their words, for a place where an app path is no link; others are left alone */
export const withoutAppLinks = (markdown: string): string =>
  markdown.replace(LINK, (whole, label: string, href: string) =>
    appLinkPath(href) === null ? whole : label,
  );
