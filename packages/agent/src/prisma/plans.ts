import { type Database, toJson } from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import { type Plan, PlanInputSchema } from "../plan.ts";
import type { PlanStore } from "../ports.ts";

/** The plan of a conversation is one JSON column; it survives a restart of the worker */
export class PrismaPlans implements PlanStore {
  constructor(private readonly prisma: Database) {}

  async current(conversationId: string): Promise<Plan | null> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { plan: true },
    });
    const parsed = PlanInputSchema.safeParse(conversation?.plan);
    return parsed.success ? parsed.data : null;
  }

  async saveForRun(runId: string, plan: Plan | null): Promise<void> {
    const run = await this.prisma.agentRun.findUnique({
      where: { id: runId },
      select: { conversationId: true },
    });
    if (!run) return;
    await this.prisma.conversation.update({
      where: { id: run.conversationId },
      data: { plan: plan === null ? Prisma.DbNull : toJson(plan) },
    });
  }
}
