import { isListedHost } from "./network-hosts.ts";
import { PermissionDenied } from "./permission-denied.ts";
import type { OutboundAnswer, OutboundRequest } from "./outbound-wire.ts";

/** `guardedFetch` of the core in production, which refuses private addresses */
export type OutboundTransport = (url: URL, init: RequestInit) => Promise<Response>;

const MAX_REDIRECTS = 3;
const REDIRECTS = new Set([301, 302, 303, 307, 308]);
const DROPPED = [
  "connection",
  "content-length",
  "cookie",
  "host",
  "proxy-authorization",
  "transfer-encoding",
];

interface Hop {
  url: URL;
  method: OutboundRequest["method"];
  headers: Headers;
  body: Uint8Array<ArrayBuffer> | undefined;
}

export interface OutboundCaller {
  slug: string;
  listed: readonly string[];
  transport: OutboundTransport;
}

function allowed(caller: OutboundCaller, url: URL): URL {
  if (url.protocol !== "https:" || url.username !== "" || url.password !== "") {
    throw new PermissionDenied(`${caller.slug} may only call https addresses without a login`);
  }
  if (!isListedHost(url, caller.listed)) {
    throw new PermissionDenied(`${caller.slug} calls ${url.host}, add it to permissions.network`);
  }
  return url;
}

function parsed(caller: OutboundCaller, address: string, base?: URL): URL {
  if (!URL.canParse(address, base?.href)) {
    throw new PermissionDenied(`${caller.slug} was given an address that is not a URL`);
  }
  return allowed(caller, new URL(address, base));
}

function firstHop(caller: OutboundCaller, request: OutboundRequest): Hop {
  const headers = new Headers(request.headers);
  for (const name of DROPPED) headers.delete(name);
  return {
    url: parsed(caller, request.url),
    method: request.method,
    headers,
    body:
      request.body === undefined ? undefined : new Uint8Array(Buffer.from(request.body, "base64")),
  };
}

function nextHop(caller: OutboundCaller, hop: Hop, status: number, location: string): Hop {
  const url = parsed(caller, location, hop.url);
  const elsewhere = url.origin !== hop.url.origin;
  const becomesGet =
    (status === 303 && hop.method !== "HEAD") || (status < 303 && hop.method === "POST");
  const body = becomesGet ? undefined : hop.body;
  if (elsewhere && body !== undefined) {
    throw new Error(`${hop.url.host} redirected a request with a body to ${url.host}`);
  }
  return {
    url,
    method: becomesGet ? "GET" : hop.method,
    // what the module wrote for one origin, a token among it, is not repeated to another
    headers: elsewhere ? new Headers() : hop.headers,
    body,
  };
}

async function readAtMost(response: Response, maxBytes: number): Promise<Uint8Array> {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    total += next.value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error(`The answer is larger than ${maxBytes} bytes`);
    }
    chunks.push(next.value);
  }
  return Buffer.concat(chunks, total);
}

async function exchange(
  caller: OutboundCaller,
  request: OutboundRequest,
  signal: AbortSignal,
): Promise<OutboundAnswer> {
  let hop = firstHop(caller, request);
  for (let redirects = 0; ; redirects += 1) {
    const response = await caller.transport(hop.url, {
      method: hop.method,
      headers: hop.headers,
      ...(hop.body !== undefined && { body: hop.body }),
      redirect: "manual",
      credentials: "omit",
      signal,
    });
    const location = response.headers.get("location");
    if (!REDIRECTS.has(response.status) || location === null) {
      const headers = Object.fromEntries(response.headers);
      delete headers["set-cookie"];
      const body = await readAtMost(response, request.maxBytes);
      return {
        status: response.status,
        url: hop.url.href,
        headers,
        body: Buffer.from(body).toString("base64"),
      };
    }
    await response.body?.cancel();
    if (redirects === MAX_REDIRECTS) throw new Error("Too many redirects");
    hop = nextHop(caller, hop, response.status, location);
  }
}

/** One request of a module: every hop is held to the manifest, the whole of it to a time and a size */
export async function performOutbound(
  caller: OutboundCaller,
  request: OutboundRequest,
): Promise<OutboundAnswer> {
  const signal = AbortSignal.timeout(request.timeoutMs);
  try {
    return await exchange(caller, request, signal);
  } catch (error: unknown) {
    if (error instanceof PermissionDenied) throw error;
    // the host alone: an address may carry a key in its query
    const host = URL.canParse(request.url) ? new URL(request.url).host : "the address";
    const reason = signal.aborted
      ? `no answer within ${request.timeoutMs} ms`
      : error instanceof Error
        ? error.message
        : String(error);
    // oxlint-disable-next-line eslint/preserve-caught-error -- the cause may spell out the address
    throw new Error(`Request to ${host} failed: ${reason.replaceAll(request.url, host)}`);
  }
}
