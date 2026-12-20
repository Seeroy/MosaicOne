/** The MCP servers of the owner: connecting, checking, calling their tools (ADR-0030) */
import { rm } from "node:fs/promises";
import { AppError, CommonErrors, RequestContext, toJson } from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import { ExtensionErrors } from "./errors.ts";
import { mergedValues, missingFields, sealValues, type Values } from "./fields.ts";
import { connectMcp, type McpAnswer } from "./mcp-client.ts";
import { serverKey } from "./mcp-names.ts";
import { checkPin, planDigest } from "./pin.ts";
import { requireRuntime } from "./runtimes.ts";
import { examine } from "./server-check.ts";
import { homeOf, isSignedIn, launchSpec, secretsOf, valuesOf } from "./server-connection.ts";
import type { McpServersDeps } from "./server-deps.ts";
import { planOf, type ServerPlan, type ServerSource } from "./server-plan.ts";
import { claimSignInState, finishSignIn, startSignIn } from "./server-sign-in.ts";
import { fieldsOf, type ServerRow, serverView, type ServerView } from "./server-view.ts";

const MAX_SERVERS = 30;

export interface ServerChange {
  enabled?: boolean | undefined;
  askBeforeWrite?: boolean | undefined;
  title?: string | undefined;
  values?: Record<string, string | null> | undefined;
}

export class McpServers {
  constructor(private readonly deps: McpServersDeps) {}

  values(row: ServerRow): Values {
    return valuesOf(this.deps, row);
  }

  secretsOf(row: ServerRow): string[] {
    return secretsOf(this.deps, row);
  }

  view(row: ServerRow): ServerView {
    return serverView(row, this.values(row), isSignedIn(this.deps, row));
  }

  async rows(): Promise<ServerRow[]> {
    return this.deps.prisma.mcpServer.findMany({ orderBy: { createdAt: "asc" } });
  }

  async list(): Promise<ServerView[]> {
    return (await this.rows()).map((row) => this.view(row));
  }

  async row(id: string): Promise<ServerRow> {
    const row = await this.deps.prisma.mcpServer.findFirst({ where: { id } });
    if (!row) throw new AppError(CommonErrors.NOT_FOUND);
    return row;
  }

  /** What would be connected; a command this machine cannot start is refused here, before any card or row */
  async plan(source: ServerSource): Promise<ServerPlan> {
    const plan = await planOf(source, this.deps.registry);
    if (this.deps.remoteOnly && (plan.command !== null || plan.url === null))
      throw new AppError(ExtensionErrors.MCP_ONLY_REMOTE_ALLOWED);
    if (plan.command !== null) requireRuntime(plan.command);
    return plan;
  }

  private async checkUrl(url: string): Promise<void> {
    const check = await this.deps.checkAddress(url);
    if (!check.ok) {
      throw new AppError(ExtensionErrors.MCP_ADDRESS_REJECTED, { detail: check.error });
    }
  }

  /** Stores the server and asks for its first check; one that does not answer is kept with its error */
  async add(
    source: ServerSource,
    values: Record<string, string> = {},
    pin?: string,
  ): Promise<ServerView> {
    const plan = await this.plan(source);
    checkPin(pin, planDigest(plan));
    if (plan.url !== null) await this.checkUrl(plan.url);
    const existing = await this.deps.prisma.mcpServer.findMany({ select: { key: true } });
    if (existing.length >= MAX_SERVERS) {
      throw new AppError(ExtensionErrors.EXTENSION_LIMIT, {
        detail: `No more than ${MAX_SERVERS} servers`,
      });
    }
    const filled = mergedValues(plan.values, values, plan.fields);
    const row = await this.deps.prisma.mcpServer.create({
      data: {
        userId: RequestContext.userId(),
        key: serverKey(
          plan.registryName ?? plan.title,
          new Set(existing.map((server) => server.key)),
        ),
        title: plan.title,
        description: plan.description,
        transport: plan.transport,
        url: plan.url,
        command: plan.command,
        args: plan.args,
        registryName: plan.registryName,
        version: plan.version,
        fields: toJson(plan.fields),
        values: sealValues(this.deps.secrets, filled),
        tools: [],
      },
    });
    return this.requestCheck(row.id);
  }

  async change(id: string, change: ServerChange): Promise<ServerView> {
    const row = await this.row(id);
    const values = change.values && mergedValues(this.values(row), change.values, fieldsOf(row));
    const updated = await this.deps.prisma.mcpServer.update({
      where: { id },
      data: {
        ...(change.enabled !== undefined && { enabled: change.enabled }),
        ...(change.askBeforeWrite !== undefined && { askBeforeWrite: change.askBeforeWrite }),
        ...(change.title !== undefined && { title: change.title }),
        ...(values && { values: sealValues(this.deps.secrets, values) }),
      },
    });
    this.deps.pool.drop(id);
    return values ? this.requestCheck(id) : this.view(updated);
  }

  /** Queues a new connection to the server; a missing key is known at once and needs no worker */
  async requestCheck(id: string): Promise<ServerView> {
    const row = await this.row(id);
    if (row.command !== null) requireRuntime(row.command);
    this.deps.pool.drop(id);
    const idle = { checkId: null, checkQueuedAt: null, problem: Prisma.DbNull };
    if (missingFields(fieldsOf(row), this.values(row)).length > 0) {
      return this.view(
        await this.deps.prisma.mcpServer.update({
          where: { id },
          data: { ...idle, status: "needs_keys", lastError: null, checkedAt: new Date() },
        }),
      );
    }
    const checkId = crypto.randomUUID();
    const queued = await this.deps.prisma.mcpServer.update({
      where: { id },
      data: { checkId, checkQueuedAt: new Date(), problem: Prisma.DbNull },
    });
    try {
      await this.deps.enqueueCheck({ userId: queued.userId, serverId: id, checkId });
    } catch (error: unknown) {
      await this.deps.prisma.mcpServer.update({ where: { id }, data: idle });
      throw error;
    }
    return this.view(queued);
  }

  /** The check itself, run by the worker; null when the server is gone or a newer check replaced this one */
  async runCheck(id: string, checkId: string): Promise<ServerView | null> {
    const row = await this.deps.prisma.mcpServer.findFirst({ where: { id, checkId } });
    if (!row) return null;
    this.deps.pool.drop(id);
    const outcome = await examine(this.deps, row);
    const saved = await this.deps.prisma.mcpServer.updateMany({
      where: { id, checkId },
      data: {
        status: outcome.status,
        lastError: outcome.lastError,
        problem: outcome.problem ? toJson(outcome.problem) : Prisma.DbNull,
        checkedAt: new Date(),
        checkId: null,
        checkQueuedAt: null,
        ...(outcome.tools && { tools: toJson(outcome.tools) }),
      },
    });
    return saved.count === 1 ? this.view(await this.row(id)) : null;
  }

  /** Takes the latest version the registry has, keeping what the owner filled in */
  async update(id: string): Promise<ServerView> {
    const row = await this.row(id);
    if (row.registryName === null) return this.requestCheck(id);
    const plan = await this.plan({
      kind: "registry",
      name: row.registryName,
      mode: row.transport === "stdio" ? "local" : "remote",
    });
    if (plan.url !== null) await this.checkUrl(plan.url);
    await this.deps.prisma.mcpServer.update({
      where: { id },
      data: {
        description: plan.description,
        transport: plan.transport,
        url: plan.url,
        command: plan.command,
        args: plan.args,
        version: plan.version,
        fields: toJson(plan.fields),
        values: sealValues(this.deps.secrets, mergedValues(this.values(row), {}, plan.fields)),
        // a sign-in belongs to the address it was made for
        ...(plan.url !== row.url && { oauth: null }),
      },
    });
    return this.requestCheck(id);
  }

  async remove(id: string): Promise<ServerView> {
    const row = await this.row(id);
    this.deps.pool.drop(id);
    await this.deps.prisma.mcpServer.delete({ where: { id } });
    await rm(homeOf(this.deps, row), { recursive: true, force: true });
    return this.view(row);
  }

  /** Starts the sign-in of a remote server: the address the owner's browser has to open */
  async authorize(id: string): Promise<{ url: string | null }> {
    return startSignIn(this.deps, await this.row(id));
  }

  claimState(state: string): Promise<string | null> {
    return claimSignInState(this.deps.prisma, state);
  }

  async finishAuthorization(id: string, code: string): Promise<ServerView> {
    await finishSignIn(this.deps, await this.row(id), code);
    return this.requestCheck(id);
  }

  /** One call of a tool over the connection the process keeps for the server */
  call(row: ServerRow, tool: string, input: Record<string, unknown>): Promise<McpAnswer> {
    const spec = launchSpec(this.deps, row);
    const signature = JSON.stringify([row.url, row.command, row.args, row.version, row.values]);
    return this.deps.pool.use(
      row.id,
      signature,
      () => connectMcp(spec, this.deps.fetch),
      (connection) => connection.call(tool, input),
    );
  }
}
