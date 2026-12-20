import { type Database, recordAudit, redact, RequestContext, toJson } from "@mosaic/core";
import type { DraftEditor } from "../draft-edit-tool.ts";
import type { DraftReplyPart } from "../reply-notes.ts";

/** The same limit a module has for the drafts it makes */
const MAX_PAYLOAD_BYTES = 64 * 1024;

/** What the module says about a payload of one of its entities */
export type CheckDraft = (
  slug: string,
  entity: string,
  payload: unknown,
) => Promise<{ errors: ReadonlyArray<{ path: string; message: string }> }>;

export function draftEditor(
  prisma: Database,
  check: CheckDraft,
  draft: DraftReplyPart,
  runId: string,
): DraftEditor {
  return {
    async replace(payload) {
      if (JSON.stringify(payload).length > MAX_PAYLOAD_BYTES)
        throw new Error("The draft is too big");
      const { errors } = await check(draft.module, draft.entity, payload);
      if (errors.length > 0) {
        const list = errors.map((error) => `${error.path || "payload"}: ${error.message}`);
        throw new Error(redact(list.join("; ")));
      }
      const changed = await prisma.moduleDraft.updateMany({
        where: {
          id: draft.draftId,
          moduleSlug: draft.module,
          kind: "entity",
          status: "pending",
          expiresAt: { gt: new Date() },
        },
        data: { payload: toJson(payload), error: null },
      });
      if (changed.count === 0) throw new Error("The draft is already decided or expired");
      await recordAudit(prisma, {
        userId: RequestContext.userId(),
        action: `draft.${draft.module}.${draft.entity}.edit`,
        category: "module",
        source: "agent",
        actor: "agent",
        moduleId: draft.module,
        resourceType: "module_draft",
        resourceId: draft.draftId,
        details: { input: toJson(payload) },
        result: "success",
        agentRunId: runId,
      });
    },
  };
}
