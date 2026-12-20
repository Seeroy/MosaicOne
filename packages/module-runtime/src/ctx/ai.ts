import type { ModuleCtx } from "@mosaic/sdk";
import { createModuleAiCalls } from "../ai-calls.ts";
import type { CtxEnv } from "./env.ts";
import { once } from "./registrations.ts";

export function ctxAi(
  { options, grants, call, registered }: CtxEnv,
  automation: () => string | undefined,
): ModuleCtx["ai"] {
  return {
    ...createModuleAiCalls(call, automation),
    providers: {
      register(definition) {
        const declared =
          options.process === "host" ? grants.permissions.aiProvider : options.aiProvider;
        if (!declared) {
          throw new Error(
            `${options.slug} has no permissions.aiProvider, it cannot add AI providers`,
          );
        }
        // a host only keeps it: the core reads it from `describe` and holds the key itself (ADR-0039)
        if (options.process === "host") {
          once(registered.hostProviders, "Provider", definition.id, definition);
          return;
        }
        if (!options.providers) {
          throw new Error(`${options.slug}: AI providers are not available in this process`);
        }
        registered.disposers.push(options.providers.register(definition, options.slug));
      },
    },
  };
}
