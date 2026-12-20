import type { ModuleCtx } from "@mosaic/sdk";
import { OutboundAnswerSchema } from "../outbound-wire.ts";
import type { CtxEnv } from "./env.ts";

const encoded = (body: string | Uint8Array): string =>
  Buffer.from(typeof body === "string" ? new TextEncoder().encode(body) : body).toString("base64");

/** `ctx.http.fetch`: the request is made by the core, also for a module that runs inside it */
export const ctxFetch =
  (call: CtxEnv["call"]): ModuleCtx["http"]["fetch"] =>
  async ({ body, ...request }) => {
    const answer = OutboundAnswerSchema.parse(
      await call("http.fetch", { ...request, ...(body !== undefined && { body: encoded(body) }) }),
    );
    return { ...answer, body: new Uint8Array(Buffer.from(answer.body, "base64")) };
  };
