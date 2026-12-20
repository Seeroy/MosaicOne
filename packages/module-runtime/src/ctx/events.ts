import type { ModuleCtx } from "@mosaic/sdk";
import { canSubscribe } from "../grants.ts";
import { PermissionDenied } from "../permission-denied.ts";
import type { CtxEnv } from "./env.ts";

export function ctxEvents({ options, grants, call, registered }: CtxEnv): ModuleCtx["events"] {
  const versions = new Map<string, number>();
  const publish = async (type: string, payload: unknown, userId: string): Promise<void> => {
    await call("events.emit", { userId, type, payload, version: versions.get(type) ?? 1 });
  };
  return {
    define(type, definition) {
      const { version } = definition;
      if (!grants.publishes.includes(type)) {
        throw new PermissionDenied(
          `${options.slug} does not list ${type} in events.publishes of the manifest`,
        );
      }
      const known = versions.get(type);
      if (!Number.isInteger(version) || version < 1 || (known !== undefined && known !== version)) {
        throw new Error(`${options.slug}: ${type} needs one version, a whole number from 1`);
      }
      versions.set(type, version);
      return {
        type,
        version,
        async emit(payload, emitOptions) {
          await publish(type, definition.payload.parse(payload), emitOptions.userId);
        },
      };
    },
    async emit(type, payload, emitOptions) {
      await publish(type, payload, emitOptions.userId);
    },
    on(type, handler) {
      // the manager checks the same again from the manifest when it reads what the module registered
      if (!canSubscribe(grants, type)) {
        throw new PermissionDenied(
          `${options.slug} may not subscribe to ${type}: add it to permissions.events.subscribe`,
        );
      }
      registered.eventHandlers.set(type, [...(registered.eventHandlers.get(type) ?? []), handler]);
    },
  };
}
