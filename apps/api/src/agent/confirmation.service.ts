import type { ConfirmationLevel } from "@mosaic/agent";
import { resetConfirmationLevel } from "@mosaic/agent/confirmation";
import {
  AppError,
  CommonErrors,
  type Database,
  diffChanges,
  InjectPrisma,
  recordAudit,
  RequestContext,
} from "@mosaic/core";
import type { User } from "@mosaic/db";
import { Injectable } from "@nestjs/common";
import { PROJECT_OF_CONVERSATION, toConversationView } from "./conversation-view.ts";

const SETTINGS = { askBeforeWrite: true, planApproval: true } as const;

type ConfirmationSettings = Pick<User, "askBeforeWrite" | "planApproval">;

/** how much the agent asks before it writes (ADR-0047) */
@Injectable()
export class ConfirmationService {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  /** reached only from a web session or a bot button (ADR-0047) */
  async setConfirmation(conversationId: string, level: ConfirmationLevel) {
    const found = await this.prisma.conversation.findFirst({
      where: { id: conversationId, kind: { not: "job" } },
      select: { confirmationLevel: true },
    });
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
    const updated = await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { confirmationLevel: level },
      include: PROJECT_OF_CONVERSATION,
    });
    if (found.confirmationLevel !== level)
      await this.auditConfirmation(conversationId, found.confirmationLevel, level);
    return toConversationView(updated);
  }

  /** a new talk asks again */
  async resetConfirmation(conversationId: string): Promise<void> {
    const found = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { confirmationLevel: true },
    });
    if (found && (await resetConfirmationLevel(this.prisma, conversationId)))
      await this.auditConfirmation(conversationId, found.confirmationLevel, "ask");
  }

  private auditConfirmation(
    conversationId: string,
    from: ConfirmationLevel,
    to: ConfirmationLevel,
  ): Promise<void> {
    const store = RequestContext.current();
    return recordAudit(this.prisma, {
      userId: RequestContext.userId(),
      action: "chat.confirmation",
      category: "conversations",
      source: store?.channel ?? "web",
      actor: "owner",
      resourceType: "conversation",
      resourceId: conversationId,
      changes: [{ field: "confirmation", from, to }],
      result: "success",
      ip: store?.ip,
      sessionId: store?.sessionId,
    });
  }

  async confirmationSettings(): Promise<ConfirmationSettings> {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: RequestContext.userId() },
      select: SETTINGS,
    });
  }

  async setConfirmationSettings(change: {
    askBeforeWrite?: boolean | undefined;
    planApproval?: ConfirmationSettings["planApproval"] | undefined;
  }): Promise<ConfirmationSettings> {
    const before = await this.confirmationSettings();
    const after = await this.prisma.user.update({
      where: { id: RequestContext.userId() },
      data: {
        ...(change.askBeforeWrite !== undefined && { askBeforeWrite: change.askBeforeWrite }),
        ...(change.planApproval !== undefined && { planApproval: change.planApproval }),
      },
      select: SETTINGS,
    });
    RequestContext.auditNote({ changes: diffChanges({ ...before }, { ...after }) });
    return after;
  }
}
