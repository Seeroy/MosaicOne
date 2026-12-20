import type { z } from "zod";

/** A module route answered with an error status; `body` is what the module sent, for its own error screens */
export class ModuleApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`Module route answered ${status}`);
  }
}

export interface ModuleApi {
  /** GET /api/m/<slug><path>, the answer checked against the schema: a route that changed shape fails loudly */
  get<Schema extends z.ZodType>(
    path: string,
    schema: Schema,
    query?: Record<string, string>,
  ): Promise<z.output<Schema>>;
  /** POST, PATCH or DELETE with a JSON body; the same cookie session as the rest of the hub */
  send<Schema extends z.ZodType>(
    method: "POST" | "PATCH" | "PUT" | "DELETE",
    path: string,
    schema: Schema,
    options?: { body?: unknown; query?: Record<string, string> },
  ): Promise<z.output<Schema>>;
}

export function createModuleApi(slug: string): ModuleApi {
  const call = async <Schema extends z.ZodType>(
    method: string,
    path: string,
    schema: Schema,
    query: Record<string, string> | undefined,
    body: unknown,
  ): Promise<z.output<Schema>> => {
    const search = query ? `?${new URLSearchParams(query).toString()}` : "";
    const response = await fetch(`/api/m/${slug}${path}${search}`, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? {} : { "content-type": "application/json" },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    const parsed: unknown = text === "" ? null : JSON.parse(text);
    if (!response.ok) throw new ModuleApiError(response.status, parsed);
    return schema.parse(parsed);
  };
  return {
    get: (path, schema, query) => call("GET", path, schema, query, undefined),
    send: (method, path, schema, options) =>
      call(method, path, schema, options?.query, options?.body),
  };
}
