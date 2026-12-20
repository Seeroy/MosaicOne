import { lookup } from "node:dns/promises";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import { Readable } from "node:stream";
import { isOwnNetworkIp, isPrivateIp } from "./ip-ranges.ts";

// without this a custom endpoint would allow SSRF into the internal network

export interface GuardOptions {
  /** development only: local and private addresses are allowed, and so is plain http */
  allowPrivate: boolean;
  /** an https-less provider on a public address; the API key then travels in clear text */
  allowHttp: boolean;
}

export type EndpointCheck = { ok: true; url: string } | { ok: false; error: string };

export class EndpointRejectedError extends Error {
  // other layers tell a refused address from a network failure by the name, without importing this package
  override readonly name = "EndpointRejectedError";

  /** `unresolved`: the domain did not resolve just now, which a network hiccup does too */
  constructor(
    message: string,
    readonly unresolved = false,
  ) {
    super(message);
  }
}

type Resolved = { ok: true; address: string } | { ok: false; error: string; unresolved?: true };

/** null: the name does not resolve just now */
type Resolver = (hostname: string) => Promise<string[] | null>;

async function addressesOf(hostname: string): Promise<string[] | null> {
  const host = hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return [host];
  try {
    return (await lookup(host, { all: true })).map((entry) => entry.address);
  } catch {
    return null;
  }
}

const UNRESOLVED = { ok: false, error: "The domain does not resolve", unresolved: true } as const;

/** Every address of the domain must be public; the first one is returned and used for the connection */
async function resolvePublic(hostname: string, resolve: Resolver = addressesOf): Promise<Resolved> {
  const addresses = await resolve(hostname);
  if (!addresses) return UNRESOLVED;
  const [first] = addresses;
  if (!first || addresses.some(isPrivateIp)) {
    return { ok: false, error: "Local and private addresses are not allowed" };
  }
  return { ok: true, address: first };
}

export interface EndpointGuard {
  checkEndpoint(raw: string): Promise<EndpointCheck>;
  /** redirects are refused and http goes to the checked IP, otherwise redirects or DNS rebinding reach inside */
  guardedFetch(input: string | URL | Request, init?: RequestInit): Promise<Response>;
}

/** The guard for everything that is not a call to a model provider: the permission for private addresses never applies */
export function createStrictEndpointGuard(options: Pick<GuardOptions, "allowHttp">): EndpointGuard {
  const real = createEndpointGuard({ allowHttp: options.allowHttp, allowPrivate: false });
  // chosen per call, so a test that puts the real guards back also reaches guards made earlier
  const current = (): EndpointGuard => strictGuardFactory?.(options) ?? real;
  return {
    checkEndpoint: (raw) => current().checkEndpoint(raw),
    guardedFetch: (input, init) => current().guardedFetch(input, init),
  };
}

type StrictGuardFactory = (options: Pick<GuardOptions, "allowHttp">) => EndpointGuard;
let strictGuardFactory: StrictGuardFactory | null = null;

/** Only `@mosaic/ai/testing/guards` calls this: a test process stands local fixtures in for public hosts */
export function replaceStrictGuards(factory: StrictGuardFactory | null): void {
  strictGuardFactory = factory;
}

/** What tests replace: the name lookup and the certificates an https server is trusted by */
export interface GuardTesting {
  resolve?: Resolver;
  ca?: string | Buffer;
  /** where the checked address is really dialled, so a test server can stand in for a public host */
  dial?: (address: string) => string;
}

export function createEndpointGuard(
  options: GuardOptions,
  testing: GuardTesting = {},
): EndpointGuard {
  const resolve = testing.resolve ?? addressesOf;
  return {
    async checkEndpoint(raw) {
      let url: URL;
      try {
        url = new URL(raw.trim());
      } catch {
        return { ok: false, error: "Not a URL, for example https://api.example.com/v1" };
      }
      const allowHttp = options.allowHttp || options.allowPrivate;
      if (url.protocol !== "https:" && !(allowHttp && url.protocol === "http:")) {
        return { ok: false, error: "https:// is required" };
      }
      if (url.username || url.password)
        return { ok: false, error: "A login and password in the URL are not supported" };
      if (!options.allowPrivate) {
        const resolved = await resolvePublic(url.hostname, resolve);
        if (!resolved.ok) return { ok: false, error: resolved.error };
      }
      return { ok: true, url: `${url.origin}${url.pathname.replace(/\/+$/, "")}` };
    },

    async guardedFetch(input, init) {
      // "manual" lets the web reader check every redirect hop itself
      const fetchOptions: RequestInit = {
        ...init,
        redirect: init?.redirect === "manual" ? "manual" : "error",
      };
      if (options.allowPrivate) return fetch(input, fetchOptions);
      const url = new URL(input instanceof Request ? input.url : String(input));
      const resolved = await resolvePublic(url.hostname, resolve);
      if (!resolved.ok)
        throw new EndpointRejectedError(
          `Endpoint rejected: ${resolved.error}`,
          resolved.unresolved,
        );
      if (url.protocol === "http:") return sendTo(resolved.address, input, init, fetchOptions);
      // the name is looked up once, so the address that was checked is the one connected to
      const request =
        input instanceof Request ? new Request(input, init) : new Request(String(input), init);
      return sendSecureTo(resolved.address, request, fetchOptions, testing);
    },
  };
}

/** An https request that connects to the checked address and still speaks to the name: TLS name, certificate and Host stay */
function sendSecureTo(
  address: string,
  request: Request,
  options: RequestInit,
  testing: GuardTesting,
): Promise<Response> {
  const { ca } = testing;
  const url = new URL(request.url);
  const dialled = testing.dial?.(address) ?? address;
  const family = isIP(dialled) === 6 ? 6 : 4;
  return new Promise<Response>((resolve, reject) => {
    const headers: Record<string, string> = {};
    request.headers.forEach((value, name) => {
      // the body comes back as it was sent: nothing here unpacks it
      if (name.toLowerCase() !== "accept-encoding") headers[name] = value;
    });
    const outgoing = httpsRequest(
      {
        host: url.hostname.replace(/^\[|\]$/g, ""),
        port: url.port === "" ? 443 : Number(url.port),
        path: `${url.pathname}${url.search}`,
        method: request.method,
        headers,
        ...(ca !== undefined && { ca }),
        // the one place the name is turned into an address, and it is the address already checked
        lookup: (_host, lookupOptions, done) => {
          if (lookupOptions.all === true) done(null, [{ address: dialled, family }]);
          else done(null, dialled, family);
        },
      },
      (incoming) => {
        const status = incoming.statusCode ?? 502;
        if (status >= 300 && status < 400 && options.redirect !== "manual") {
          incoming.destroy();
          reject(new TypeError("Redirects are not followed"));
          return;
        }
        const responseHeaders = new Headers();
        for (const [name, value] of Object.entries(incoming.headers)) {
          for (const item of Array.isArray(value) ? value : [value]) {
            if (item !== undefined) responseHeaders.append(name, item);
          }
        }
        const empty = request.method === "HEAD" || status === 204 || status === 304;
        if (empty) incoming.resume();
        resolve(
          new Response(empty ? null : Readable.toWeb(incoming), {
            status,
            headers: responseHeaders,
          }),
        );
      },
    );
    outgoing.on("error", reject);
    request.signal.addEventListener("abort", () => outgoing.destroy(request.signal.reason), {
      once: true,
    });
    if (request.signal.aborted) {
      outgoing.destroy(request.signal.reason);
      return;
    }
    request
      .arrayBuffer()
      .then((body) => outgoing.end(body.byteLength > 0 ? new Uint8Array(body) : undefined))
      .catch(reject);
  });
}

/** An http request that goes to the very address that was checked, under the name it was asked by */
async function sendTo(
  address: string,
  input: string | URL | Request,
  init: RequestInit | undefined,
  options: RequestInit,
): Promise<Response> {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const headers = new Headers(input instanceof Request ? input.headers : init?.headers);
  headers.set("Host", url.host);
  url.hostname = isIP(address) === 6 ? `[${address}]` : address;
  const body = init?.body ?? (input instanceof Request ? await input.arrayBuffer() : undefined);
  const method = init?.method ?? (input instanceof Request ? input.method : undefined);
  return fetch(url, {
    ...options,
    headers,
    ...(body !== undefined && { body }),
    ...(method !== undefined && { method }),
  });
}

type Reach = { to: "own"; address: string } | { to: "public" } | { to: "refused"; error: string };

async function reachOf(hostname: string): Promise<Reach | typeof UNRESOLVED> {
  const addresses = await addressesOf(hostname);
  if (!addresses) return UNRESOLVED;
  const [first] = addresses;
  if (first && addresses.every(isOwnNetworkIp)) return { to: "own", address: first };
  if (first && !addresses.some(isPrivateIp)) return { to: "public" };
  return { to: "refused", error: "Link-local, metadata and mixed addresses are not allowed" };
}

/** Checks an address the owner allows to be local or private, before it is stored */
export async function checkPrivateEndpoint(raw: string): Promise<EndpointCheck> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, error: "Not a URL, for example http://localhost:11434/v1" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:")
    return { ok: false, error: "http:// or https:// is required" };
  if (url.username || url.password)
    return { ok: false, error: "A login and password in the URL are not supported" };
  const reach = await reachOf(url.hostname);
  if ("ok" in reach) return { ok: false, error: reach.error };
  if (reach.to === "refused") return { ok: false, error: reach.error };
  if (reach.to === "public" && url.protocol === "http:")
    return { ok: false, error: "https:// is required for a public address" };
  return { ok: true, url: `${url.origin}${url.pathname.replace(/\/+$/, "")}` };
}

/** permission covers only this origin, everything else goes through fallback */
export function createPrivateFetch(
  baseUrl: string,
  fallback: (input: string | URL | Request, init?: RequestInit) => Promise<Response>,
): (input: string | URL | Request, init?: RequestInit) => Promise<Response> {
  const permitted = new URL(baseUrl).origin;
  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.origin !== permitted) return fallback(input, init);
    const reach = await reachOf(url.hostname);
    if ("ok" in reach) throw new EndpointRejectedError(`Endpoint rejected: ${reach.error}`, true);
    if (reach.to === "public") return fallback(input, init);
    if (reach.to === "refused")
      throw new EndpointRejectedError(`Endpoint rejected: ${reach.error}`);
    const options: RequestInit = { ...init, redirect: "error" };
    return url.protocol === "http:"
      ? sendTo(reach.address, input, init, options)
      : fetch(input, options);
  };
}
