/** what Express takes for `trust proxy`: a number of hops or a list of addresses and ranges */
export type TrustProxy = number | string[];

const HOPS = /^\d{1,2}$/;

/** unset trusts a proxy on this machine only, so a client cannot choose its own address in X-Forwarded-For */
export function parseTrustedProxies(value: string | undefined): TrustProxy {
  const text = value?.trim() ?? "";
  if (text === "") return ["loopback"];
  if (HOPS.test(text)) return Number(text);
  return text
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
}

export const TRUSTED_PROXIES_PATTERN = /^\s*(\d{1,2}|[\w.:/-]+(\s*,\s*[\w.:/-]+)*)\s*$/;

/** a trusted proxy usually ends TLS, and a cookie of an http address is not marked Secure */
export function plainHttpWarning(env: {
  NODE_ENV: string;
  PUBLIC_URL: string;
  TRUSTED_PROXIES?: string | undefined;
}): string | null {
  if (env.NODE_ENV !== "production" || !env.TRUSTED_PROXIES) return null;
  if (new URL(env.PUBLIC_URL).protocol !== "http:") return null;
  return "PUBLIC_URL is http while a proxy is trusted: if TLS ends at the proxy, set PUBLIC_URL to https, or the session cookie goes without Secure";
}
