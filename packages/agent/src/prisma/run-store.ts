import type { UsageTotals } from "@mosaic/ai";
import { type Database, toJson } from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import type { ContextReport } from "../context.ts";
import type { RunStore } from "../ports.ts";

export class PrismaRuns implements RunStore {
  constructor(private readonly prisma: Database) {}

  async saveContext(runId: string, report: ContextReport): Promise<void> {
    await this.prisma.agentRun.update({ where: { id: runId }, data: { context: toJson(report) } });
  }

  async saveUsage(runId: string, usage: UsageTotals): Promise<void> {
    await this.prisma.agentRun.update({ where: { id: runId }, data: { usage: toJson(usage) } });
  }

  async saveFallback(
    runId: string,
    fallback: { from: string; to: string; code: string },
  ): Promise<void> {
    await this.prisma.agentRun.update({
      where: { id: runId },
      data: { fallback: toJson(fallback) },
    });
  }

  async markRunning(runId: string): Promise<void> {
    await this.prisma.agentRun.update({
      where: { id: runId },
      data: { status: "running", startedAt: new Date() },
    });
  }

  async finish(runId: string, result: Parameters<RunStore["finish"]>[1]): Promise<void> {
    await this.prisma.agentRun.update({
      where: { id: runId },
      data: {
        status: result.status,
        steps: result.steps,
        usage: toJson(result.usage),
        finishedAt: new Date(),
        ...(result.error && {
          errorCode: result.error.code,
          errorParams: result.error.params ? toJson(result.error.params) : Prisma.DbNull,
          errorDetail: result.error.detail ?? null,
        }),
      },
    });
  }
}
