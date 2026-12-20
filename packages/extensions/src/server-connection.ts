/** How a stored server is reached: its keys, its sign-in and the launch of a connection */
import { AppError } from "@mosaic/core";
import { ExtensionErrors } from "./errors.ts";
import { MAX_ERROR_CHARS } from "./mcp-client.ts";
import { join } from "node:path";
import { redactSecrets } from "@mosaic/agent";
import { openValues, argumentsOf, envOf, headersOf, secretTexts, type Values } from "./fields.ts";
import type { LaunchSpec } from "./mcp-client.ts";
import { openOAuth, sealOAuth, ServerOAuth } from "./oauth.ts";
import { requireRuntime } from "./runtimes.ts";
import { fieldsOf, type ServerRow } from "./server-view.ts";
import type { McpServersDeps } from "./server-deps.ts";

export const OAUTH_CALLBACK_PATH = "/api/extensions/oauth/callback";
export const REMOTE_OAUTH_CALLBACK_PATH = "/api/mcp/oauth/callback";

export const valuesOf = (deps: McpServersDeps, row: ServerRow): Values =>
  openValues(deps.secrets, row.values);

export const isSignedIn = (deps: McpServersDeps, row: ServerRow): boolean =>
  openOAuth(deps.secrets, row.oauth).tokens !== undefined;

/** Everything that must not come back in an answer or an error of the server */
export function secretsOf(deps: McpServersDeps, row: ServerRow): string[] {
  const { tokens, client } = openOAuth(deps.secrets, row.oauth);
  return [
    ...secretTexts(valuesOf(deps, row)),
    ...[tokens?.access_token, tokens?.refresh_token, client?.client_secret].filter(
      (value) => value !== undefined,
    ),
  ];
}

export const safeError = (deps: McpServersDeps, row: ServerRow, message: string): string =>
  redactSecrets(message, secretsOf(deps, row)).slice(0, MAX_ERROR_CHARS);

export const homeOf = (deps: McpServersDeps, row: ServerRow): string =>
  join(deps.dataDir, "extensions", "mcp", row.userId, row.id);

export function oauthProvider(deps: McpServersDeps, id: string, state?: string): ServerOAuth {
  const { prisma, secrets } = deps;
  const redirectUrl = new URL(
    deps.callbackPath ?? OAUTH_CALLBACK_PATH,
    deps.publicUrl ?? "http://localhost:3000",
  ).href;
  return new ServerOAuth(
    {
      read: async () =>
        openOAuth(
          secrets,
          (await prisma.mcpServer.findFirstOrThrow({ where: { id }, select: { oauth: true } }))
            .oauth,
        ),
      write: async (data) => {
        await prisma.mcpServer.update({ where: { id }, data: { oauth: sealOAuth(secrets, data) } });
      },
    },
    redirectUrl,
    state,
  );
}

export function launchSpec(deps: McpServersDeps, row: ServerRow): LaunchSpec {
  // whatever the row says, a process is never started for an account that may only reach outwards
  if (deps.remoteOnly && (row.transport === "stdio" || row.command !== null))
    throw new AppError(ExtensionErrors.MCP_ONLY_REMOTE_ALLOWED);
  if (row.command !== null) requireRuntime(row.command);
  const values = valuesOf(deps, row);
  const fields = fieldsOf(row);
  if (row.transport !== "stdio") {
    return {
      kind: row.transport,
      url: row.url ?? "",
      headers: headersOf(fields, values),
      ...(isSignedIn(deps, row) && { auth: oauthProvider(deps, row.id) }),
    };
  }
  return {
    kind: "stdio",
    command: row.command ?? "",
    args: [...row.args, ...argumentsOf(fields, values)],
    env: envOf(fields, values),
    folder: homeOf(deps, row),
    caches: join(deps.dataDir, "extensions"),
  };
}
