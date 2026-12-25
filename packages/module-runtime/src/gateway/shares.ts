import { AppError, type LiveShare, ShareErrors } from "@mosaic/core";
import type { GatewayServices } from "../gateway-services.ts";
import { z } from "zod";
import type { ModuleGrants } from "../grants.ts";
import { PermissionDenied } from "../permission-denied.ts";
import { boundShare } from "../user-binding.ts";
import { type Handler, method } from "./method.ts";
import { JsonObjectSchema, Key, UserId } from "./params.ts";

const Kind = z.string().min(1).max(40);

/** what the manifest declares and the owner of the hub saw at installation */
function requireKind(grants: ModuleGrants, kind: string): void {
  if (!grants.shares.some((share) => share.kind === kind)) {
    throw new PermissionDenied(`${grants.slug} declares no shares of kind ${kind}`);
  }
}

const REPORT_WINDOW_MS = 30_000;

/** grants just opened to write: a revoke deletes the row while the write it allowed may still be unreported */
const justOpened = new Map<string, { share: LiveShare; until: number }>();

const openedKey = (slug: string, userId: string, grantId: string): string =>
  `${slug}:${userId}:${grantId}`;

function rememberOpened(slug: string, userId: string, share: LiveShare): void {
  const now = Date.now();
  for (const [key, entry] of justOpened) if (entry.until <= now) justOpened.delete(key);
  justOpened.set(openedKey(slug, userId, share.grantId), { share, until: now + REPORT_WINDOW_MS });
}

/**
 * The grant a finished write is reported under, in a call the core bound as one that may write.
 * It opens no data: every statement is still checked against the grant by the database
 */
async function reportableGrant(
  grants: ModuleGrants,
  services: GatewayServices,
  userId: string,
  grantId: string,
): Promise<LiveShare> {
  if (!boundShare()?.write)
    throw new PermissionDenied(`${grants.slug}: this call may not write shared data`);
  const found = (await services.shares.live(userId, { space: grants.slug })).find(
    (share) => share.grantId === grantId && share.level === "write",
  );
  if (found) return found;
  const opened = justOpened.get(openedKey(grants.slug, userId, grantId));
  if (opened && opened.until > Date.now()) return opened.share;
  throw new PermissionDenied(`${grants.slug}: no such grant`);
}

// whether this entry may open anything is read from the call the core itself bound, never from the parameters
export const SHARE_HANDLERS = {
  "shares.received": method(
    z.object({ userId: UserId, kind: Kind }),
    async ({ grants, services }, { userId, kind }) => {
      requireKind(grants, kind);
      const entry = boundShare();
      if (!entry) return [];
      const found = await services.shares.live(userId, {
        space: grants.slug,
        kind,
        ...(entry.assistant && { assistant: true }),
      });
      if (found.length > 0 && entry.seen) entry.seen.opened = true;
      return found.map(({ resourceId, ownerName, level }) => ({
        id: resourceId,
        ownerName,
        level,
      }));
    },
  ),
  "shares.open": method(
    z.object({ userId: UserId, kind: Kind, id: Key, level: z.enum(["read", "write"]) }),
    async ({ grants, services }, { userId, kind, id, level }) => {
      requireKind(grants, kind);
      const entry = boundShare();
      if (!entry) return null;
      const [found] = await services.shares.live(userId, {
        space: grants.slug,
        kind,
        resourceId: id,
        ...(entry.assistant && { assistant: true }),
      });
      if (!found) return null;
      if (entry.seen) entry.seen.opened = true;
      if (level === "write" && !(entry.write && found.level === "write")) {
        throw new AppError(ShareErrors.SHARE_READ_ONLY);
      }
      const { grantId, ownerId, ownerName } = found;
      // each opening to write counts, so one editor cannot flood the events and notices of an owner
      if (level === "write") {
        await services.shares.takeWrite(grantId);
        rememberOpened(grants.slug, userId, found);
      }
      return { grantId, ownerId, ownerName, level: found.level };
    },
  ),
  // the owner deleted the thing: nobody keeps a grant on what is gone
  "shares.end": method(
    z.object({ userId: UserId, kind: Kind, id: Key }),
    async ({ grants, services }, { userId, kind, id }) => {
      requireKind(grants, kind);
      await services.shares.end(userId, { space: grants.slug, kind, resourceId: id });
    },
  ),
  // a write into what somebody shared is in the audit log of both, so the owner can see who changed it
  "shares.log": method(
    z.object({
      userId: UserId,
      grantId: z.uuid(),
      action: z.string().regex(/^[a-z0-9_.]{1,60}$/),
      details: JsonObjectSchema.optional(),
    }),
    async ({ grants, services }, { userId, grantId, action, details }) => {
      const found = await reportableGrant(grants, services, userId, grantId);
      const line = { action: `${grants.slug}.${action}`, details: { ...details, grant: grantId } };
      await services.audit.note(grants.slug, grants.id, {
        userId,
        ...line,
        details: { ...line.details, owner: found.ownerName, ownerId: found.ownerId },
      });
      await services.audit.note(grants.slug, grants.id, {
        userId: found.ownerId,
        ...line,
        details: { ...line.details, by: found.recipientName, byId: userId },
      });
      await services.shares.changed(grantId, userId);
    },
  ),
  // an event of the module for the owner of what an editor changed: the owner's own handlers settle what is theirs
  "shares.emit": method(
    z.object({
      userId: UserId,
      grantId: z.uuid(),
      type: z.string(),
      payload: JsonObjectSchema,
      version: z.number().int().min(1).default(1),
    }),
    async ({ grants, services }, { userId, grantId, type, payload, version }) => {
      if (!boundShare()?.write)
        throw new PermissionDenied(`${grants.slug}: this call may not write shared data`);
      if (!grants.publishes.includes(type)) {
        throw new PermissionDenied(`${grants.slug} does not list ${type} in events.publishes`);
      }
      const found = await reportableGrant(grants, services, userId, grantId);
      await services.shares.emit(grants.slug, {
        ownerId: found.ownerId,
        actorId: userId,
        type,
        version,
        payload,
      });
    },
  ),
} satisfies Record<string, Handler>;
