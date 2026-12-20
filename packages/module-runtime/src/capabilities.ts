import { AppError, LimitErrors, RightsErrors, ShareErrors } from "@mosaic/core";
import { AI_HANDLERS } from "./gateway/ai.ts";
import { ARTIFACT_HANDLERS } from "./gateway/artifacts.ts";
import { ATTACHMENT_HANDLERS } from "./gateway/attachments.ts";
import { CALENDAR_HANDLERS } from "./gateway/calendar.ts";
import { EVENT_HANDLERS } from "./gateway/events.ts";
import { HTTP_HANDLERS } from "./gateway/http.ts";
import { MEMORY_HANDLERS } from "./gateway/memory.ts";
import type { Handler } from "./gateway/method.ts";
import { NOTIFY_HANDLERS } from "./gateway/notify.ts";
import { SCHEDULER_HANDLERS } from "./gateway/scheduler.ts";
import { SHARE_HANDLERS } from "./gateway/shares.ts";
import { STORAGE_HANDLERS } from "./gateway/storage.ts";
import { VAULT_HANDLERS } from "./gateway/vault.ts";
import type { GatewayServices } from "./gateway-services.ts";
import type { ModuleGrants } from "./grants.ts";
import { PermissionDenied } from "./permission-denied.ts";
import { requireBoundUser } from "./user-binding.ts";

const HANDLERS = {
  ...AI_HANDLERS,
  ...SCHEDULER_HANDLERS,
  ...STORAGE_HANDLERS,
  ...EVENT_HANDLERS,
  ...MEMORY_HANDLERS,
  ...NOTIFY_HANDLERS,
  ...CALENDAR_HANDLERS,
  ...ARTIFACT_HANDLERS,
  ...ATTACHMENT_HANDLERS,
  ...VAULT_HANDLERS,
  ...HTTP_HANDLERS,
  ...SHARE_HANDLERS,
} satisfies Record<string, Handler>;

export type CoreMethod = keyof typeof HANDLERS;

export const isCoreMethod = (name: string): name is CoreMethod => name in HANDLERS;

/** Anything that carries a module's calls to the core: the gateway itself inside the core, RPC from a host */
export interface CoreLink {
  call(method: CoreMethod, params: unknown): Promise<unknown>;
}

/** what an account is refused reaches a module of either process as a refusal with its code */
const ACCOUNT_REFUSALS: ReadonlySet<string> = new Set([
  LimitErrors.ACCOUNT_STORAGE_FULL,
  LimitErrors.ACCOUNT_FILE_TOO_LARGE,
  LimitErrors.MODULE_NETWORK_RATE_LIMITED,
  RightsErrors.WEB_SEARCH_NOT_ALLOWED,
  ShareErrors.SHARE_READ_ONLY,
]);

function accountRefusal(slug: string, error: unknown): PermissionDenied | null {
  if (!(error instanceof AppError) || !ACCOUNT_REFUSALS.has(error.code)) return null;
  const params = Object.fromEntries(
    Object.entries(error.params ?? {}).map(([key, value]) => [key, String(value)]),
  );
  return new PermissionDenied(`${slug}: ${error.message}`, { code: error.code, params });
}

/** in-process and isolated modules both go through it, so a host gets no more than a built-in one */
export class CoreGateway implements CoreLink {
  constructor(
    private readonly grants: ModuleGrants,
    private readonly services: GatewayServices,
  ) {}

  async call(name: CoreMethod, params: unknown): Promise<unknown> {
    // checked in one place for every method that names a user, whatever the method does with the name
    if (typeof params === "object" && params !== null && "userId" in params) {
      requireBoundUser(this.grants.slug, params.userId);
    }
    try {
      return await HANDLERS[name]({ grants: this.grants, services: this.services }, params);
    } catch (error: unknown) {
      throw accountRefusal(this.grants.slug, error) ?? error;
    }
  }
}
