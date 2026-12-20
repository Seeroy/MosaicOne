import { AskErrors, type AskPayload, settleNotification } from "@mosaic/agent/asks";
import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  RequestContext,
  toJson,
} from "@mosaic/core";
import { Injectable } from "@nestjs/common";
import type { AskRow } from "./ask-views.service.ts";

/** the rows of questions and the moves between their states */
@Injectable()
export class AskRows {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  async find(id: string): Promise<AskRow> {
    const row = await this.prisma.agentAsk.findFirst({ where: { id } });
    if (!row || (row.moduleSlug !== null && !RequestContext.seesModule(row.moduleSlug)))
      throw new AppError(CommonErrors.NOT_FOUND);
    return row;
  }

  async waiting(id: string): Promise<AskRow> {
    const row = await this.find(id);
    if ((row.status !== "open" && row.status !== "ready") || row.expiresAt <= new Date())
      throw new AppError(AskErrors.ASK_NOT_WAITING);
    return row;
  }

  /** so a double tap or a second channel does nothing twice */
  async claim(
    row: AskRow,
    data: { answeredIn?: string; error?: null; expiresAt?: Date },
  ): Promise<void> {
    const claimed = await this.prisma.agentAsk.updateMany({
      where: { id: row.id, status: row.status },
      data: { ...data, status: "working" },
    });
    if (claimed.count === 0) throw new AppError(AskErrors.ASK_NOT_WAITING);
  }

  async claimed<T>(row: AskRow, work: () => Promise<T>): Promise<T> {
    await this.claim(row, {});
    try {
      const done = await work();
      await this.prisma.agentAsk.updateMany({
        where: { id: row.id },
        data: { status: row.status, error: null },
      });
      return done;
    } catch (error: unknown) {
      await this.prisma.agentAsk.updateMany({
        where: { id: row.id },
        data: { status: row.status },
      });
      throw error;
    }
  }

  async keep(row: AskRow, payload: AskPayload, status: AskRow["status"]): Promise<void> {
    await this.prisma.agentAsk.updateMany({
      where: { id: row.id },
      data: {
        payload: toJson(payload),
        status,
        ...(status === "done" && { decidedAt: new Date() }),
      },
    });
    if (status === "done" || status === "declined") await settleNotification(this.prisma, row.id);
  }

  async close(row: AskRow, status: "done" | "declined" | "muted"): Promise<void> {
    const closed = await this.prisma.agentAsk.updateMany({
      where: { id: row.id, status: { in: ["open", "ready"] } },
      data: { status, decidedAt: new Date() },
    });
    if (closed.count === 0) throw new AppError(AskErrors.ASK_NOT_WAITING);
    await settleNotification(this.prisma, row.id);
  }
}
