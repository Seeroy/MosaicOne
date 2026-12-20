export type ModuleFetchMethod = "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE";

/** An outgoing request of a module; the core makes it, only to a host of `permissions.network` */
export interface ModuleFetchRequest {
  /** `https` only, without a login or password */
  url: string;
  /** `GET` when left out */
  method?: ModuleFetchMethod | undefined;
  /** `host`, `cookie` and the headers of the connection are dropped */
  headers?: Readonly<Record<string, string>> | undefined;
  /** up to 1 MB */
  body?: string | Uint8Array | undefined;
  /** for the whole exchange, redirects included; 20 000 when left out, at most 30 000 */
  timeoutMs?: number | undefined;
  /** a longer answer fails the request; 5 MB when left out, at most 15 MB */
  maxBytes?: number | undefined;
}

export interface ModuleFetchResponse {
  /** any status but a redirect is an answer, not an error */
  status: number;
  /** the address that answered, after redirects */
  url: string;
  /** names in lower case, without `set-cookie` */
  headers: Readonly<Record<string, string>>;
  body: Uint8Array;
}
