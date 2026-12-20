/** Why a read failed in a way the agent can tell the owner about; the tools turn it into `{ error }` */
export type WebFailure =
  | "invalid_url"
  | "blocked"
  | "robots"
  | "http_status"
  | "too_large"
  | "unsupported_type"
  | "empty"
  | "timeout"
  | "network"
  | "bad_feed"
  | "unknown_source";

export class WebError extends Error {
  constructor(
    readonly failure: WebFailure,
    message: string,
  ) {
    super(message);
    this.name = "WebError";
  }
}

export const describeFailure = (error: unknown): string =>
  error instanceof WebError ? error.message : "The request failed";
