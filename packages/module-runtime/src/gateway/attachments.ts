import { z } from "zod";
import type { AttachmentsSink } from "../attachments/attachments-sink.ts";
import { ModuleGrantErrors } from "../owner-grants.ts";
import { PermissionDenied } from "../permission-denied.ts";
import { requireBoundUser } from "../user-binding.ts";
import { type GatewayContext, type Handler, method } from "./method.ts";
import { UserId } from "./params.ts";

const Id = z.uuid();
const Pass = z.string().min(1).max(2000);

async function allowed({ grants, services }: GatewayContext): Promise<AttachmentsSink> {
  if (!grants.permissions.attachments) {
    throw new PermissionDenied(`${grants.slug} has no permissions.attachments`);
  }
  // a module inside the hub needs no grant; anything else without a reader of grants is refused
  const granted =
    services.insideHub === true ||
    (await services.ownerGrants?.(grants.slug, "attachments")) === true;
  if (!granted) {
    throw new PermissionDenied(
      `${grants.slug} needs the owner's permission for chat attachments: Settings, Modules`,
      {
        code: ModuleGrantErrors.MODULE_GRANT_REQUIRED,
        params: { module: grants.slug, grant: "attachments" },
      },
    );
  }
  if (!services.attachments) {
    throw new PermissionDenied(`${grants.slug}: chat attachments are not available here`);
  }
  return services.attachments;
}

/** every touch of a file is a line of the audit log, refusals included */
async function audited<Result>(
  gateway: GatewayContext,
  call: { userId: string; action: "keep" | "read" | "release"; id: string },
  work: (sink: AttachmentsSink) => Promise<Result>,
): Promise<Result> {
  const record = (error?: string): Promise<void> =>
    gateway.services.audit.access(gateway.grants, {
      userId: call.userId,
      action: `attachments.${call.action}`,
      resourceType: "artifact",
      resourceId: call.id,
      error,
    });
  let result: Result;
  try {
    result = await work(await allowed(gateway));
  } catch (error: unknown) {
    await record(error instanceof Error ? error.message : String(error));
    throw error;
  }
  await record(result === null ? "not a file this module may use" : undefined);
  return result;
}

const base64Of = (bytes: Uint8Array): string => Buffer.from(bytes).toString("base64");

export const ATTACHMENT_HANDLERS = {
  "attachments.list": method(z.object({ pass: Pass }), async (gateway, { pass }) => {
    const sink = await allowed(gateway);
    const scope = sink.open(gateway.grants.slug, pass);
    requireBoundUser(gateway.grants.slug, scope.userId);
    return sink.list(scope);
  }),
  "attachments.keep": method(z.object({ pass: Pass, id: Id }), async (gateway, { pass, id }) => {
    const sink = await allowed(gateway);
    const scope = sink.open(gateway.grants.slug, pass);
    requireBoundUser(gateway.grants.slug, scope.userId);
    return audited(gateway, { userId: scope.userId, action: "keep", id }, () =>
      sink.keep(scope, id),
    );
  }),
  "attachments.get": method(z.object({ userId: UserId, id: Id }), async (gateway, { userId, id }) =>
    (await allowed(gateway)).get(gateway.grants.slug, userId, id),
  ),
  "attachments.read": method(z.object({ userId: UserId, id: Id }), (gateway, { userId, id }) =>
    audited(gateway, { userId, action: "read", id }, async (sink) => {
      const found = await sink.read(gateway.grants.slug, userId, id);
      if (!found) return null;
      const { bytes, ...file } = found;
      return { ...file, base64: base64Of(bytes) };
    }),
  ),
  "attachments.release": method(z.object({ userId: UserId, id: Id }), (gateway, { userId, id }) =>
    audited(gateway, { userId, action: "release", id }, (sink) =>
      sink.release(gateway.grants.slug, userId, id),
    ),
  ),
} satisfies Record<string, Handler>;
