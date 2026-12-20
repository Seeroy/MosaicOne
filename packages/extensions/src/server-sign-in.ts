/** The OAuth sign-in of a remote server: start, claim of the state, exchange of the code */
import { AppError, CommonErrors, type Database, hashToken, newToken } from "@mosaic/core";
import { auth } from "@modelcontextprotocol/sdk/client/auth.js";
import { ExtensionErrors } from "./errors.ts";
import { oauthProvider, safeError } from "./server-connection.ts";
import type { McpServersDeps } from "./server-deps.ts";
import type { ServerRow } from "./server-view.ts";

const OAUTH_WINDOW_MS = 10 * 60 * 1000;

function signInFailed(deps: McpServersDeps, row: ServerRow, error: unknown): AppError {
  const message = error instanceof Error ? error.message : String(error);
  return new AppError(ExtensionErrors.MCP_OAUTH_FAILED, {
    detail: safeError(deps, row, message),
  });
}

/** The address the owner's browser has to open, null when the server needs no sign-in */
export async function startSignIn(
  deps: McpServersDeps,
  row: ServerRow,
): Promise<{ url: string | null }> {
  if (row.transport === "stdio" || row.url === null) {
    throw new AppError(CommonErrors.BAD_REQUEST, { detail: "Only a remote server has a sign-in" });
  }
  const state = newToken();
  await deps.prisma.mcpServer.update({
    where: { id: row.id },
    data: { oauth: null, oauthState: hashToken(state), oauthStateAt: new Date() },
  });
  const provider = oauthProvider(deps, row.id, state);
  try {
    await auth(provider, { serverUrl: row.url, fetchFn: deps.fetch });
  } catch (error: unknown) {
    throw signInFailed(deps, row, error);
  }
  const url = provider.authorizationUrl;
  if (!url) return { url: null };
  // the browser is sent there, so nothing but a web address will do
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw signInFailed(deps, row, new Error("The sign-in address is not a web address"));
  }
  return { url: url.href };
}

/** The server whose sign-in this state started; a state works once and for a short while */
export async function claimSignInState(prisma: Database, state: string): Promise<string | null> {
  const hash = hashToken(state);
  const since = new Date(Date.now() - OAUTH_WINDOW_MS);
  const found = await prisma.mcpServer.findFirst({
    where: { oauthState: hash, oauthStateAt: { gt: since } },
    select: { id: true },
  });
  if (!found) return null;
  const claimed = await prisma.mcpServer.updateMany({
    where: { id: found.id, oauthState: hash },
    data: { oauthState: null, oauthStateAt: null },
  });
  return claimed.count === 1 ? found.id : null;
}

export async function finishSignIn(
  deps: McpServersDeps,
  row: ServerRow,
  code: string,
): Promise<void> {
  try {
    await auth(oauthProvider(deps, row.id), {
      serverUrl: row.url ?? "",
      authorizationCode: code,
      fetchFn: deps.fetch,
    });
  } catch (error: unknown) {
    throw signInFailed(deps, row, error);
  }
}
