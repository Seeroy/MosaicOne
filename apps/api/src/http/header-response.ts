/** the part of the express response a handler needs to set headers */
export interface HeaderResponse {
  setHeader(name: string, value: string): unknown;
}
