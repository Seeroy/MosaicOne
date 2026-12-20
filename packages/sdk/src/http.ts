import type { z } from "zod";
export interface HttpRequest {
  method: string;
  /** path below /api/m/<slug> */
  path: string;
  query: Record<string, string>;
  body: unknown;
  userId: string;
  /** the owner's language and zone, as a tool run gets them */
  locale: string;
  timeZone: string;
}

/** Names the entry of the audit log for calls that are steps of one action, such as the pieces of an upload */
export interface RouteAudit {
  /** `[a-z0-9_.]`, written as `module.<slug>.<action>` */
  action: string;
  /** successful calls with the same action and id within an hour share one entry */
  resourceId: string;
  resourceName?: string | undefined;
}

export interface HttpResponse {
  status: number;
  body: unknown;
  audit?: RouteAudit | undefined;
}

export interface HttpRoute {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  /** a successful call of the route counts as a call of this write tool for `ctx.asks` */
  records?: string | undefined;
  handler(request: HttpRequest): Promise<HttpResponse> | HttpResponse;
}

/** The answer of a route to a request that fails its schema */
export const invalidRequest = (error: z.ZodError): HttpResponse => ({
  status: 400,
  body: { error: "invalid", issues: error.issues.map((issue) => issue.message) },
});

export const NOT_FOUND: HttpResponse = { status: 404, body: { error: "not_found" } };
