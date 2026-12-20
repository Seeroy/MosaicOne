/** redirects are followed by hand so the guard checks every hop */
export type Fetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 20_000;

export class FetchFailure extends Error {
  override readonly name = "FetchFailure";
}

async function follow(fetch: Fetch, url: URL, headers: Record<string, string>): Promise<Response> {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (current.protocol !== "https:" && current.protocol !== "http:") {
      throw new FetchFailure(`${current.protocol} addresses are not read`);
    }
    const response = await fetch(current, {
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || location === null) return response;
    await response.body?.cancel();
    current = new URL(location, current);
  }
  throw new FetchFailure("Too many redirects");
}

/** The body of a successful GET, cut off as soon as it passes `limit` bytes */
export async function download(
  fetch: Fetch,
  url: string | URL,
  limit: number,
  headers: Record<string, string> = {},
): Promise<Uint8Array> {
  const response = await follow(fetch, new URL(url), { "User-Agent": "MosaicOne", ...headers });
  if (!response.ok) {
    await response.body?.cancel();
    throw new FetchFailure(`${new URL(url).host} answered ${response.status}`);
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body?.getReader();
  if (!reader) return Buffer.concat(chunks);
  let chunk = await reader.read();
  while (!chunk.done) {
    size += chunk.value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new FetchFailure(`The answer is larger than ${limit} bytes`);
    }
    chunks.push(chunk.value);
    chunk = await reader.read();
  }
  return Buffer.concat(chunks);
}

export async function downloadJson(
  fetch: Fetch,
  url: string | URL,
  limit: number,
  headers?: Record<string, string>,
): Promise<unknown> {
  const bytes = await download(fetch, url, limit, headers);
  return JSON.parse(new TextDecoder().decode(bytes));
}
