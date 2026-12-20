import type { ClientInfo } from "./principal.ts";

export interface ClientRequest {
  ip?: string | undefined;
  headers: Record<string, string | string[] | undefined>;
}

export const clientOf = (request: ClientRequest): ClientInfo => {
  const agent = request.headers["user-agent"];
  return {
    ip: request.ip ?? null,
    userAgent: typeof agent === "string" ? agent.slice(0, 300) : null,
  };
};
