import { z } from "zod";
import type { ModuleRef } from "../grants.ts";
import { AI_REQUEST_FIELDS } from "../ai-wire.ts";
import { PermissionDenied } from "../permission-denied.ts";
import { type GatewayContext, type Handler, method } from "./method.ts";
import { AutomationKey, UserId } from "./params.ts";

const AI_CALLER_FIELDS = { userId: UserId, automation: AutomationKey.optional() };

/** the manifest names the role, who asks and what it may spend come from the grants */
function aiOf({ grants, services }: GatewayContext, role: string) {
  const granted = grants.permissions.ai;
  if (!granted) throw new PermissionDenied(`${grants.slug} has no permissions.ai`);
  if (!granted.roles.some((candidate) => candidate === role)) {
    throw new PermissionDenied(`${grants.slug} did not list the role ${role} in permissions.ai`);
  }
  if (!services.ai) {
    throw new PermissionDenied(`${grants.slug}: models cannot be asked in this process`);
  }
  const module: ModuleRef = { id: grants.id, slug: grants.slug };
  return { ai: services.ai, caller: { module, dailyTokens: granted.dailyTokens } };
}

export const AI_HANDLERS = {
  "ai.complete": method(
    z.object({ ...AI_CALLER_FIELDS, ...AI_REQUEST_FIELDS.complete }),
    (gateway, request) => {
      const { ai, caller } = aiOf(gateway, request.role);
      return ai.complete({ ...request, ...caller });
    },
  ),
  "ai.transcribe": method(
    z.object({ ...AI_CALLER_FIELDS, ...AI_REQUEST_FIELDS.transcribe }),
    (gateway, request) => {
      const { ai, caller } = aiOf(gateway, "voice");
      return ai.transcribe({ ...request, ...caller });
    },
  ),
  "ai.describeImage": method(
    z.object({ ...AI_CALLER_FIELDS, ...AI_REQUEST_FIELDS.describeImage }),
    (gateway, request) => {
      const { ai, caller } = aiOf(gateway, "vision");
      return ai.describeImage({ ...request, ...caller });
    },
  ),
  "ai.generateImage": method(
    z.object({ ...AI_CALLER_FIELDS, ...AI_REQUEST_FIELDS.generateImage }),
    (gateway, request) => {
      const { ai, caller } = aiOf(gateway, "image");
      return ai.generateImage({ ...request, ...caller });
    },
  ),
} satisfies Record<string, Handler>;
