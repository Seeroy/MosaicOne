import { TextDecoder } from "node:util";
import { WebError } from "./errors.ts";
import type { DomainLimiter, Fetcher } from "./ports.ts";

export const DEFAULT_USER_AGENT = "MosaicOne/1.0 (personal assistant; web reader)";
const MAX_REDIRECTS = 5;

export interface HttpOptions {
  fetch: Fetcher;
  limiter: DomainLimiter;
  userAgent?: string;
  timeoutMs?: number;
}

interface GetOptions {
  accept?: string;
  headers?: Record<string, string>;
  /** the body is read up to this many bytes */
  maxBytes: number;
  /** past `maxBytes`: cut the body (a page is still readable) instead of failing (JSON is not) */
  truncate?: boolean;
  signal?: AbortSignal | undefined;
}

export interface HttpResponse {
  /** the address after redirects */
  url: string;
  status: number;
  contentType: string;
  body: Uint8Array;
  truncated: boolean;
}

export interface HttpClient {
  get(url: string, options: GetOptions): Promise<HttpResponse>;
}

const REDIRECTS = new Set([301, 302, 303, 307, 308]);

async function readBody(
  response: Response,
  maxBytes: number,
  truncate: boolean,
): Promise<{ body: Uint8Array; truncated: boolean }> {
  if (!response.body) return { body: new Uint8Array(), truncated: false };
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      if (!truncate) throw new WebError("too_large", "The response is larger than the size limit");
      chunks.push(value.subarray(0, value.byteLength - (size - maxBytes)));
      return { body: concat(chunks), truncated: true };
    }
    chunks.push(value);
  }
  return { body: concat(chunks), truncated: false };
}

function concat(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

export function parseHttpUrl(raw: string, base?: string): URL {
  let url: URL;
  try {
    url = new URL(raw, base);
  } catch {
    throw new WebError("invalid_url", "Not a valid URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new WebError("invalid_url", "Only http and https addresses can be read");
  }
  if (url.username || url.password) {
    throw new WebError("invalid_url", "Addresses with a login and password are not supported");
  }
  return url;
}

/** redirects are followed hop by hop, so every hop goes through the guard again */
export function createHttpClient(options: HttpOptions): HttpClient {
  const userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  const timeoutMs = options.timeoutMs ?? 10_000;

  return {
    async get(rawUrl, get) {
      const timeout = AbortSignal.timeout(timeoutMs);
      const signal = get.signal ? AbortSignal.any([get.signal, timeout]) : timeout;
      let url = parseHttpUrl(rawUrl);
      for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
        await options.limiter.wait(url.host, signal);
        let response: Response;
        try {
          response = await options.fetch(url, {
            method: "GET",
            redirect: "manual",
            signal,
            headers: {
              "User-Agent": userAgent,
              Accept: get.accept ?? "*/*",
              ...get.headers,
            },
          });
        } catch (error: unknown) {
          if (timeout.aborted) throw new WebError("timeout", "The site did not answer in time");
          if (error instanceof Error && error.name === "EndpointRejectedError") {
            throw new WebError("blocked", "The address is local or private, so it is not read");
          }
          if (get.signal?.aborted) throw error;
          throw new WebError("network", "The site could not be reached");
        }
        const location = response.headers.get("location");
        if (REDIRECTS.has(response.status) && location) {
          await response.body?.cancel();
          url = parseHttpUrl(location, url.href);
          continue;
        }
        try {
          const { body, truncated } = await readBody(response, get.maxBytes, get.truncate === true);
          return {
            url: url.href,
            status: response.status,
            contentType: response.headers.get("content-type") ?? "",
            body,
            truncated,
          };
        } catch (error: unknown) {
          if (error instanceof WebError) throw error;
          if (timeout.aborted) throw new WebError("timeout", "The site did not answer in time");
          throw new WebError("network", "The response was cut off");
        }
      }
      throw new WebError("network", "Too many redirects");
    },
  };
}

export function expectOk(response: HttpResponse): HttpResponse {
  if (response.status < 200 || response.status >= 300) {
    throw new WebError("http_status", `The site answered with status ${response.status}`);
  }
  return response;
}

const META_CHARSET = /<meta[^>]+charset\s*=\s*["']?\s*([\w-]+)/i;
const HEADER_CHARSET = /charset\s*=\s*["']?([\w-]+)/i;

function supported(label: string | undefined): string | undefined {
  if (!label) return undefined;
  try {
    return new TextDecoder(label).encoding;
  } catch {
    return undefined;
  }
}

/** BOM, then the header, then a `<meta>` near the top; UTF-8 when nothing says otherwise */
export function decodeBody(body: Uint8Array, contentType: string): string {
  if (body[0] === 0xef && body[1] === 0xbb && body[2] === 0xbf) {
    return new TextDecoder("utf-8").decode(body);
  }
  const fromHeader = supported(HEADER_CHARSET.exec(contentType)?.[1]);
  if (fromHeader) return new TextDecoder(fromHeader).decode(body);
  const head = new TextDecoder("latin1").decode(body.subarray(0, 2048));
  const fromMeta = supported(META_CHARSET.exec(head)?.[1]);
  return new TextDecoder(fromMeta ?? "utf-8").decode(body);
}
