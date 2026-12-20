const WILDCARD = "*.";

function matches(entry: string, url: URL): boolean {
  const [host = "", port = ""] = entry.toLowerCase().split(":");
  // an entry names a port only when it is not the one of https, which `URL` leaves empty
  if (url.port !== (port === "443" ? "" : port)) return false;
  if (!host.startsWith(WILDCARD)) return url.hostname === host;
  const suffix = host.slice(WILDCARD.length);
  // `*.com` would open a whole zone, and the dot keeps `evilexample.com` out of `*.example.com`
  return suffix.includes(".") && url.hostname.endsWith(`.${suffix}`);
}

/** Whether `permissions.network` opens this address; `*.example.com` is any subdomain, not the domain */
export const isListedHost = (url: URL, listed: readonly string[]): boolean =>
  listed.some((entry) => matches(entry, url));
