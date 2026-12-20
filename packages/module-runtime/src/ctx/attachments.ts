import type { ModuleAttachments, ToolAttachments } from "@mosaic/sdk";
import { z } from "zod";
import type { CtxEnv } from "./env.ts";

const File = z.object({
  id: z.string(),
  name: z.string(),
  mime: z.string(),
  size: z.number(),
  path: z.string(),
});

export function ctxAttachments(call: CtxEnv["call"]): ModuleAttachments {
  return {
    async get(userId, id) {
      return File.nullable().parse(await call("attachments.get", { userId, id }));
    },
    async read(userId, id) {
      const found = File.extend({ base64: z.string() })
        .nullable()
        .parse(await call("attachments.read", { userId, id }));
      if (!found) return null;
      const { base64, ...file } = found;
      return { ...file, bytes: new Uint8Array(Buffer.from(base64, "base64")) };
    },
    async release(userId, id) {
      return z.boolean().parse(await call("attachments.release", { userId, id }));
    },
  };
}

/** The files of one tool call, reached with the pass the core made for it */
export function toolAttachments(call: CtxEnv["call"], pass: string): ToolAttachments {
  return {
    async list() {
      return z
        .array(File.extend({ current: z.boolean() }))
        .parse(await call("attachments.list", { pass }));
    },
    async keep(id) {
      const kept = File.nullable().parse(await call("attachments.keep", { pass, id }));
      if (!kept) throw new Error(`The talk of this call has no attachment ${id}`);
      return kept;
    },
  };
}
