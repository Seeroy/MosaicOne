import { createEndpointGuard, createStrictEndpointGuard } from "@mosaic/ai";

// the browser gives up after 10 seconds
const TIMEOUT_MS = 8_000;

export type RemoteFetch = (url: string, init?: RequestInit) => Promise<Response>;

/** The address did not give what it should: it is down, gone or sends something else */
export class RemoteFailure extends Error {
  override readonly name = "RemoteFailure";
}

/** `trusted`: an address from the environment of the server, which may be one of its own network */
export function remoteFetch(trusted: boolean): RemoteFetch {
  const guard = trusted
    ? createEndpointGuard({ allowHttp: true, allowPrivate: true })
    : createStrictEndpointGuard({ allowHttp: false });
  return (url, init) => guard.guardedFetch(url, init);
}

export interface RemoteOptions {
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** The bytes at an address, null when there is nothing there */
export async function fetchBytes(
  fetch: RemoteFetch,
  url: string,
  limit: number,
  { headers = {}, timeoutMs = TIMEOUT_MS }: RemoteOptions = {},
): Promise<Uint8Array | null> {
  try {
    const response = await fetch(url, {
      headers: { "user-agent": "MosaicOne", ...headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status === 404) return null;
    if (!response.ok || !response.body) throw new RemoteFailure(`${url}: ${response.status}`);
    const chunks: Uint8Array[] = [];
    let total = 0;
    // counted on the way: the length a server announces is only its word
    for await (const chunk of response.body) {
      total += chunk.byteLength;
      if (total > limit) throw new RemoteFailure(`${url}: more than ${limit} bytes`);
      chunks.push(chunk);
    }
    return new Uint8Array(Buffer.concat(chunks));
  } catch (error: unknown) {
    if (error instanceof RemoteFailure) throw error;
    throw new RemoteFailure(error instanceof Error ? error.message : String(error), {
      cause: error,
    });
  }
}

export async function fetchJson(
  fetch: RemoteFetch,
  url: string,
  limit: number,
  options?: RemoteOptions,
): Promise<unknown> {
  const bytes = await fetchBytes(fetch, url, limit, options);
  if (bytes === null) return null;
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (error: unknown) {
    throw new RemoteFailure(`${url} is not JSON`, { cause: error });
  }
}
