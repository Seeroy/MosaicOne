export interface FakeRequest {
  path: string;
  search: string;
  headers: Headers;
}

export type FakeHandler = (request: FakeRequest) => Response | Promise<Response>;

export interface FakeWeb {
  /** `http://127.0.0.1:<port>` */
  url: string;
  requests: FakeRequest[];
  /** answers GET `path` (without the query) until replaced; an unknown path is 404 */
  route(path: string, handler: FakeHandler): void;
  /** forgets the routes and the recorded requests, between tests */
  reset(): void;
  /** requests whose path starts with `prefix` */
  count(prefix: string): number;
  stop(): Promise<void>;
}

/** One local server standing in for every site the web layer talks to: no test touches the real network */
export function startFakeWeb(): FakeWeb {
  const routes = new Map<string, FakeHandler>();
  const requests: FakeRequest[] = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const url = new URL(request.url);
      const seen: FakeRequest = {
        path: url.pathname,
        search: url.search,
        headers: request.headers,
      };
      requests.push(seen);
      const handler = routes.get(url.pathname);
      return handler ? handler(seen) : new Response("not found", { status: 404 });
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    requests,
    route(path, handler) {
      routes.set(path, handler);
    },
    reset() {
      routes.clear();
      requests.length = 0;
    },
    count: (prefix) => requests.filter((request) => request.path.startsWith(prefix)).length,
    stop: () => server.stop(true),
  };
}

const reply = (body: string, type: string, status = 200): Response =>
  new Response(body, { status, headers: { "content-type": type } });

export const html = (body: string, status = 200): Response =>
  reply(body, "text/html; charset=utf-8", status);
export const xml = (body: string): Response => reply(body, "application/xml; charset=utf-8");
export const json = (body: unknown): Response => reply(JSON.stringify(body), "application/json");
export const text = (body: string): Response => reply(body, "text/plain; charset=utf-8");
