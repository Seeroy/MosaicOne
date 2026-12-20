import type { ModuleCtx } from "@mosaic/sdk";
import { z } from "zod";
import type { CtxEnv } from "./env.ts";
import { registeredOf } from "./registrations.ts";

const DraftInfo = z.object({
  id: z.string(),
  entity: z.string(),
  status: z.enum(["pending", "saving", "saved", "declined"]),
  resultId: z.string().nullable(),
  createdAt: z.string(),
  expiresAt: z.string(),
});

export function ctxDrafts({ call, registered }: CtxEnv): ModuleCtx["drafts"] {
  return {
    async create(request) {
      // checked here, where the schema lives; `commit` parses the same payload again when the owner says yes
      registeredOf(registered.entities, "entity", request.entity).schema.parse(request.payload);
      return DraftInfo.parse(await call("drafts.create", request));
    },
    async get(userId, id) {
      return DraftInfo.nullable().parse(await call("drafts.get", { userId, id }));
    },
    async discard(userId, id) {
      return z.boolean().parse(await call("drafts.discard", { userId, id }));
    },
  };
}
