import { openingShares, runForWidget } from "@mosaic/core";
import { ManifestSchema, thrownModuleError } from "@mosaic/sdk";
import { grantsOf } from "../grants.ts";
import { PermissionDenied } from "../permission-denied.ts";
import { bindUser } from "../user-binding.ts";
import { activateBackend } from "../ctx-factory.ts";
import { CoreRpcClient } from "./core-rpc.ts";
import { NO_IDLE_LIMIT } from "./no-idle-limit.ts";
import {
  type HostReply,
  HostEnvSchema,
  type HostRequest,
  HostRequestSchema,
  CallMarkSchema,
  userOfRequest,
} from "./protocol.ts";

/** Entry of the `module-host` process: activates one module and serves RPC on a unix socket */
export async function runHost(
  source: Record<string, string | undefined> = process.env,
): Promise<void> {
  const env = HostEnvSchema.parse(source);
  const grants = grantsOf(ManifestSchema.parse(JSON.parse(env.MODULE_MANIFEST)));
  const activated = await activateBackend(env.MODULE_ENTRY, {
    id: env.MODULE_ID,
    slug: env.MODULE_SLUG,
    version: env.MODULE_VERSION,
    process: "host",
    databaseUrl: env.MODULE_DATABASE_URL,
    grants,
    ...(env.MODULE_LOCALES !== undefined && { localesDir: env.MODULE_LOCALES }),
    // the core decides by the manifest, not by this process
    ...(env.MODULE_CORE_SOCKET !== undefined &&
      env.MODULE_CORE_TOKEN !== undefined && {
        link: new CoreRpcClient(env.MODULE_CORE_SOCKET, env.MODULE_CORE_TOKEN),
      }),
  }).catch((error: unknown) => {
    // the supervisor reads stdout until "ready"; this line is how the reason reaches last_error
    const cause =
      error instanceof Error && error.cause instanceof Error ? `: ${error.cause.message}` : "";
    process.stdout.write(
      `module-host failed: ${error instanceof Error ? error.message : String(error)}${cause}\n`,
    );
    process.exit(1);
  });
  const { runtime, backend } = activated;

  const server = Bun.serve({
    unix: env.MODULE_SOCKET,
    ...NO_IDLE_LIMIT,
    async fetch(request): Promise<Response> {
      const reply = await handle(request);
      return Response.json(reply);
    },
  });

  async function handle(request: Request): Promise<HostReply> {
    try {
      const body: unknown = await request.json();
      const message = HostRequestSchema.parse(body);
      const mark = CallMarkSchema.parse(body);
      const userId = userOfRequest(message);
      const entered = (): Promise<HostReply> => {
        if (userId === undefined) return answer(message);
        const bound = (): Promise<HostReply> =>
          bindUser(userId, () => answer(message), { ticket: mark.ticket });
        // the runners take the opening up exactly as they do inside the core
        return mark.share ? openingShares(mark.share, bound) : bound();
      };
      return await (mark.widget ? runForWidget(request.signal, entered) : entered());
    } catch (error: unknown) {
      const thrown = thrownModuleError(error);
      return {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
        ...(error instanceof PermissionDenied && error.refusal && { refusal: error.refusal }),
        ...(thrown && { moduleError: { code: thrown.code.slice(0, 64), params: thrown.params } }),
      };
    }
  }

  async function answer(message: HostRequest): Promise<HostReply> {
    switch (message.type) {
      case "ping":
        return { ok: true, result: "pong" };
      case "describe":
        return { ok: true, result: runtime.describe() };
      case "tool.preview":
        return {
          ok: true,
          result: await runtime.previewTool(message.name, message.input, message.context),
        };
      case "tool.summary":
        return {
          ok: true,
          result: await runtime.summarizeTool(message.name, message.input, message.context),
        };
      case "tool.undo":
        return {
          ok: true,
          result: await runtime.undoTool(message.name, message.input, message.context),
        };
      case "tool.run":
        return {
          ok: true,
          result: await runtime.runTool(message.name, message.input, message.context),
        };
      case "http":
        return { ok: true, result: await runtime.handleHttp(message.request) };
      case "brief":
        return { ok: true, result: await runtime.runBrief(message.request) };
      case "expectations":
        return { ok: true, result: await runtime.runExpectations(message.request) };
      case "counter":
        return { ok: true, result: await runtime.runCounter(message.request) };
      case "data.export":
        return { ok: true, result: await runtime.collectExport(message.request) };
      case "shares.describe":
        return { ok: true, result: await runtime.describeShares(message.kind, message.request) };
      case "calendar.layers":
        return { ok: true, result: runtime.calendarLayers() };
      case "calendar.load":
        return { ok: true, result: await runtime.loadCalendarLayer(message.id, message.range) };
      case "calendar.complete":
        await runtime.completeCalendarItem(message.id, message.completion);
        return { ok: true, result: null };
      case "calendar.change":
        await runtime.changeCalendarLayer(message.id, message.kind, message.change);
        return { ok: true, result: null };
      case "view":
        return {
          ok: true,
          result: await runtime.renderView(message.id, message.params, message.context),
        };
      case "automation.run":
        await runtime.runAutomation(message.key, message.run);
        return { ok: true, result: null };
      case "command.run":
        return {
          ok: true,
          result: await runtime.runCommand(message.name, message.args, message.context),
        };
      case "knowledge":
        return { ok: true, result: await runtime.runKnowledge(message.id, message.query) };
      case "search":
        return { ok: true, result: await runtime.runSearch(message.id, message.query) };
      case "links.resolve":
        return { ok: true, result: await runtime.runLinkResolve(message.entity, message.request) };
      case "links.search":
        return { ok: true, result: await runtime.runLinkSearch(message.entity, message.request) };
      case "entity.evaluate":
        return {
          ok: true,
          result: await runtime.evaluateEntity(message.name, message.payload, message.context),
        };
      case "entity.commit":
        return {
          ok: true,
          result: await runtime.commitEntity(message.name, message.payload, message.context),
        };
      case "entity.check":
        return { ok: true, result: await runtime.checkEntity(message.name, message.payload) };
      case "event.deliver":
        await runtime.deliverEvent(message.eventType, message.event);
        return { ok: true, result: null };
      case "provider.start":
        return {
          ok: true,
          result: await runtime.providers.start(message.kind, message.hook, message.connection),
        };
      case "provider.resume":
        return {
          ok: true,
          result: await runtime.providers.resume(message.session, message.id, message.answer),
        };
      case "provider.guess":
        return { ok: true, result: runtime.providers.guess(message.kind, message.model) };
      case "provider.billed":
        return { ok: true, result: runtime.providers.billed(message.kind, message.usage) };
      case "export.call":
        return {
          ok: true,
          result: await runtime.callExport(message.fn, message.args, message.caller),
        };
      default:
        return message satisfies never;
    }
  }

  const shutdown = async (): Promise<void> => {
    await server.stop();
    await backend.deactivate?.();
    await runtime.close();
    process.exit(0);
  };
  process.once("SIGTERM", () => void shutdown());
  process.once("SIGINT", () => void shutdown());
  // the supervisor waits for this line to measure the cold start
  process.stdout.write("module-host ready\n");
}
