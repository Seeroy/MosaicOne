import { type Database, hashToken, runAsSystem } from "@mosaic/core";
import { permissionsOf, type TokenPermissions } from "./token-scope.ts";

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
// a session row is touched at most this often, so reads do not become writes
const TOUCH_EVERY_MS = 60 * 1000;

const ACCOUNT = { role: true, blockedAt: true } as const;

export interface ClientInfo {
  ip: string | null;
  userAgent: string | null;
}

export type Principal =
  | {
      kind: "session";
      userId: string;
      administrator: boolean;
      sessionId: string;
      /** the session was opened by the Mini App */
      miniApp: boolean;
    }
  | {
      kind: "token";
      userId: string;
      administrator: boolean;
      tokenId: string;
      permissions: TokenPermissions;
      /** module slugs the token is limited to; empty is all */
      modules: readonly string[];
      mcp: boolean;
    };

/** slides the expiry; null for unknown, expired or ended sessions */
export function authenticateSession(prisma: Database, token: string): Promise<Principal | null> {
  return runAsSystem(async () => {
    const session = await prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: { select: ACCOUNT } },
    });
    const now = Date.now();
    if (!session || session.revokedAt !== null || session.expiresAt.getTime() < now) return null;
    if (session.user.blockedAt !== null) return null;
    if (now - session.lastSeenAt.getTime() > TOUCH_EVERY_MS) {
      await prisma.session.update({
        where: { id: session.id },
        data: { lastSeenAt: new Date(now), expiresAt: new Date(now + SESSION_TTL_MS) },
      });
    }
    return {
      kind: "session",
      userId: session.userId,
      administrator: session.user.role === "administrator",
      sessionId: session.id,
      miniApp: session.method === "miniapp",
    };
  });
}

/** null for unknown, revoked and expired tokens; last use is saved at most once a minute */
export function authenticateApiToken(
  prisma: Database,
  token: string,
  ip: string | null,
): Promise<Principal | null> {
  return runAsSystem(async () => {
    const row = await prisma.apiToken.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: { select: ACCOUNT } },
    });
    const now = Date.now();
    if (!row || row.revokedAt !== null || (row.expiresAt && row.expiresAt.getTime() < now))
      return null;
    if (row.user.blockedAt !== null) return null;
    if (!row.lastUsedAt || now - row.lastUsedAt.getTime() > TOUCH_EVERY_MS) {
      await prisma.apiToken.update({
        where: { id: row.id },
        data: { lastUsedAt: new Date(now), lastIp: ip },
      });
    }
    return {
      kind: "token",
      userId: row.userId,
      administrator: row.user.role === "administrator",
      tokenId: row.id,
      permissions: permissionsOf(row.permissions),
      modules: row.modules,
      mcp: row.mcp,
    };
  });
}
