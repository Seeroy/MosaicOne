import { type Database, recordAudit, RequestContext, subjectOf } from "@mosaic/core";
import { type DraftRow, PayloadSchema } from "./draft-row.ts";

type Audited = Pick<DraftRow, "userId" | "moduleSlug" | "kind" | "name"> & {
  payload: unknown;
  /** absent for a run that failed before it left a record */
  id?: string | undefined;
};

export function auditDraft(
  prisma: Database,
  subject: Audited,
  step: "run" | "save" | "decline" | "undo",
  result: "success" | "failed",
  error?: string,
): Promise<void> {
  const store = RequestContext.current();
  const tool = subject.kind === "tool";
  const label = tool ? `tool.${subject.name}` : `draft.${subject.moduleSlug}.${subject.name}`;
  // a tool that ran reads in the log like the same tool run by the agent
  const suffix = step === "run" || (step === "save" && tool) ? "" : `.${step}`;
  return recordAudit(prisma, {
    userId: subject.userId,
    action: `${label}${suffix}`,
    category: tool ? "tool" : "module",
    source: store?.channel ?? "web",
    actor: "owner",
    moduleId: subject.moduleSlug,
    resourceType: "module_draft",
    resourceId: subject.id,
    resourceName: subjectOf(subject.payload) ?? subject.name,
    details: { input: PayloadSchema.catch({}).parse(subject.payload) },
    result,
    error,
    sessionId: store?.sessionId,
    tokenId: store?.tokenId,
    ip: store?.ip,
  });
}
