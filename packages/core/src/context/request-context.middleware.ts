import { RequestContext } from "./request-context.ts";

interface RequestLike {
  /** Express resolves it through the trusted proxies */
  ip?: string | undefined;
  headers: Record<string, string | string[] | undefined>;
}

interface ResponseLike {
  setHeader(name: string, value: string): unknown;
}

const REQUEST_ID = /^[A-Za-z0-9-]{8,64}$/;

/** Opens the async context for a request; a proxy may pass its own X-Request-Id */
export function requestContextMiddleware(
  request: RequestLike,
  response: ResponseLike,
  next: () => void,
): void {
  const incoming = request.headers["x-request-id"];
  const requestId =
    typeof incoming === "string" && REQUEST_ID.test(incoming) ? incoming : crypto.randomUUID();
  response.setHeader("X-Request-Id", requestId);
  RequestContext.run({ requestId, actor: null, ip: request.ip ?? null }, next);
}
