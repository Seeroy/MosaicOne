import {
  type Database,
  recordAudit,
  RequestContext,
  runAsSystem,
  subjectOf,
  toJson,
} from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import { z } from "zod";
import { ownerChannelOf } from "../owner-calls.ts";
import type { NewToolCall, ToolCallRecord, ToolCallStore } from "../ports.ts";
import { AgentPreviewSchema } from "../preview.ts";
import { redactSecrets } from "../redact.ts";
import { viewCallOf } from "../view-actions.ts";
import { ToolViewSchema } from "../views.ts";

// every query goes through the user-scoped client inside runAsUser, so a foreign id is not found

type ToolCallRow = Awaited<ReturnType<Database["toolCall"]["findUniqueOrThrow"]>>;

const toolCallKind = z.enum(["read", "write", "destructive", "plan", "ask"]);

function toRecord(row: ToolCallRow): ToolCallRecord {
  const preview = AgentPreviewSchema.safeParse(row.preview);
  const view = ToolViewSchema.safeParse(row.view);
  return {
    id: row.id,
    runId: row.runId,
    callId: row.callId,
    name: row.name,
    title: row.title,
    kind: toolCallKind.parse(row.kind),
    input: row.input,
    output: row.output,
    status: row.status,
    preview: preview.success ? preview.data : null,
    view: view.success ? view.data : null,
    error: row.error,
    reversible: row.reversible,
    undoUntil: row.undoUntil,
    withoutCard: row.withoutCard,
    broughtContent: row.broughtContent,
    step: row.step,
  };
}

const AUDITED_STATUS: Partial<
  Record<ToolCallRow["status"], { suffix: string; result: "success" | "failed" }>
> = {
  ok: { suffix: "", result: "success" },
  error: { suffix: "", result: "failed" },
  declined: { suffix: ".declined", result: "success" },
  undone: { suffix: ".undo", result: "success" },
};

type AuditVia = "chat" | "job" | "bot";
/** the channel of the message that started the run */
const AUDIT_VIA: Readonly<Record<string, AuditVia>> = {
  web: "chat",
  miniapp: "chat",
  decision: "chat",
  telegram: "bot",
  job: "job",
};

export class PrismaToolCalls implements ToolCallStore {
  constructor(private readonly prisma: Database) {}

  async create(call: NewToolCall): Promise<ToolCallRecord> {
    const row = await this.prisma.toolCall.create({
      data: {
        userId: RequestContext.userId(),
        runId: call.runId,
        callId: call.callId,
        name: call.name,
        title: call.title,
        kind: call.kind,
        input: toJson(call.input),
        status: call.status,
        preview: call.preview ? toJson(call.preview) : Prisma.DbNull,
        view: call.view ? toJson(call.view) : Prisma.DbNull,
        output: call.output === undefined ? Prisma.DbNull : toJson(call.output),
        error: call.error ?? null,
        reversible: call.reversible,
        undoUntil: call.undoUntil ?? null,
        withoutCard: call.withoutCard ?? false,
        broughtContent: call.broughtContent ?? false,
        step: call.step ?? 0,
      },
    });
    // a reversible write is already done when it is created
    await this.audit(row);
    return toRecord(row);
  }

  async update(id: string, patch: Parameters<ToolCallStore["update"]>[1]): Promise<ToolCallRecord> {
    const row = await this.prisma.toolCall.update({
      where: { id },
      data: {
        ...(patch.status !== undefined && { status: patch.status }),
        ...(patch.output !== undefined && { output: toJson(patch.output) }),
        ...(patch.view !== undefined && { view: patch.view ? toJson(patch.view) : Prisma.DbNull }),
        ...(patch.error !== undefined && { error: patch.error }),
        ...(patch.reversible !== undefined && { reversible: patch.reversible }),
        ...(patch.undoUntil !== undefined && { undoUntil: patch.undoUntil }),
        ...(patch.decidedAt !== undefined && { decidedAt: patch.decidedAt }),
      },
    });
    if (patch.status !== undefined) await this.audit(row);
    return toRecord(row);
  }

  /** Where the run came from, in the words of the audit screen: a chat, a job or the bot */
  private async viaOf(runId: string): Promise<AuditVia> {
    const run = await runAsSystem(() =>
      this.prisma.agentRun.findUnique({
        where: { id: runId },
        select: { triggerMessageId: true },
      }),
    ).catch(() => null);
    if (!run) return "chat";
    const trigger = await runAsSystem(() =>
      this.prisma.message.findUnique({
        where: { id: run.triggerMessageId },
        select: { channel: true },
      }),
    ).catch(() => null);
    return AUDIT_VIA[trigger?.channel ?? ""] ?? "chat";
  }

  /** A write the agent made, was refused or took back goes to the audit log; reads and plan steps do not */
  private async audit(row: ToolCallRow): Promise<void> {
    const outcome = AUDITED_STATUS[row.status];
    if (outcome === undefined || (row.kind !== "write" && row.kind !== "destructive")) return;
    // a button of a view and a quick capture are the owner's own acts, not the agent's
    const own = viewCallOf(row.callId)?.channel ?? ownerChannelOf(row.callId);
    const via = own ? undefined : await this.viaOf(row.runId);
    // what the arguments said stays in the tool call; the log keeps who, what, where from and how it ended
    const subject = subjectOf(row.input);
    await recordAudit(this.prisma, {
      userId: row.userId,
      action: `tool.${row.name}${outcome.suffix}`,
      category: "tool",
      source: own ?? (via === "job" ? "automation" : via === "bot" ? "telegram" : "agent"),
      actor: own ? "owner" : "agent",
      moduleId: row.name.includes(".") ? row.name.split(".")[0] : undefined,
      resourceType: "tool_call",
      resourceId: row.id,
      resourceName: redactSecrets(subject ?? row.name),
      details: {
        kind: row.kind,
        runId: row.runId,
        ...(via !== undefined && { via }),
        ...(row.withoutCard && { withoutCard: true }),
      },
      result: outcome.result,
      error: row.error === null ? undefined : redactSecrets(row.error),
      agentRunId: row.runId,
    });
  }

  /** Rows as records, for views that list calls without loading them one by one */
  viewRows(rows: ToolCallRow[]): ToolCallRecord[] {
    return rows.map(toRecord);
  }

  async get(id: string): Promise<ToolCallRecord | null> {
    const row = await this.prisma.toolCall.findUnique({ where: { id } });
    return row ? toRecord(row) : null;
  }
}
