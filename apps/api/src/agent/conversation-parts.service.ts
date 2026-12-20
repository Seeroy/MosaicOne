import { continuePartOf, rejoinPreviousPart, startPart } from "@mosaic/agent/parts";
import { AppError, CommonErrors, type Database, InjectPrisma, RequestContext } from "@mosaic/core";
import { Injectable } from "@nestjs/common";

/** the parts of the main conversation (ADR-0048) */
@Injectable()
export class ConversationPartsService {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  async newPart(conversationId: string) {
    await this.assertMain(conversationId);
    return startPart(this.prisma, conversationId);
  }

  async continueFrom(conversationId: string, messageId: string) {
    await this.assertMain(conversationId);
    return continuePartOf(this.prisma, conversationId, messageId);
  }

  async rejoinPrevious(conversationId: string, partId: string): Promise<void> {
    await this.assertMain(conversationId);
    await rejoinPreviousPart(this.prisma, conversationId, partId);
  }

  async partSettings(): Promise<{ newPartAfterHours: number | null }> {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: RequestContext.userId() },
      select: { newPartAfterHours: true },
    });
  }

  async setPartSettings(newPartAfterHours: number | null) {
    return this.prisma.user.update({
      where: { id: RequestContext.userId() },
      data: { newPartAfterHours },
      select: { newPartAfterHours: true },
    });
  }

  /** The parts the shown messages come from and the one being talked in; null for a chat, which has no parts */
  async talkOf(conversationId: string, shown: ReadonlyArray<{ partId: string | null }>) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { kind: true, partId: true, createdAt: true },
    });
    if (conversation?.kind !== "main") return null;
    const ids = [...new Set([...shown.map((message) => message.partId), conversation.partId])];
    const rows = await this.prisma.conversationPart.findMany({
      where: { conversationId, id: { in: ids.flatMap((id) => (id === null ? [] : [id])) } },
      select: { id: true, createdAt: true },
    });
    return {
      currentPartId: conversation.partId,
      parts: [
        // the first part began with the conversation and has no row
        { id: null, startedAt: conversation.createdAt },
        ...rows.map((row) => ({ id: row.id, startedAt: row.createdAt })),
      ],
    };
  }

  private async assertMain(conversationId: string): Promise<void> {
    const found = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { kind: true },
    });
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
    if (found.kind !== "main") throw new AppError(CommonErrors.BAD_REQUEST);
  }
}
