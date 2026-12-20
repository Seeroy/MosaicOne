import { RequestContext } from "@mosaic/core";

/** a Mini App session wins over what the client says */
export const ownerChannel = (claimed: "web" | "miniapp" = "web"): "web" | "miniapp" =>
  RequestContext.current()?.channel === "miniapp" ? "miniapp" : claimed;
