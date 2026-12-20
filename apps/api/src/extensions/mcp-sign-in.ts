import { type Database, recordAudit, RequestContext } from "@mosaic/core";
import type { McpServers } from "@mosaic/extensions";
import { HttpStatus } from "@nestjs/common";
import { z } from "zod";

export const SignInCallbackSchema = z.object({
  state: z.string().max(200).optional(),
  code: z.string().max(4000).optional(),
});

export interface RedirectResponse {
  redirect(status: number, url: string): void;
}

/** a GET is not logged on its own, and this one changes something */
export async function finishMcpSignIn(
  prisma: Database,
  servers: McpServers,
  serverId: string,
  code: string,
): Promise<boolean> {
  const view = await servers.finishAuthorization(serverId, code);
  await recordAudit(prisma, {
    userId: RequestContext.userId(),
    action: "extensions.mcp.signed-in",
    category: "extensions",
    source: "web",
    actor: "owner",
    resourceType: "mcp_server",
    resourceId: view.id,
    resourceName: view.title,
    result: "success",
  });
  return view.authorized;
}

export function backToExtensions(response: RedirectResponse, publicUrl: string, ok: boolean): void {
  const target = new URL("/settings/extensions", publicUrl);
  target.searchParams.set("signin", ok ? "done" : "failed");
  response.redirect(HttpStatus.FOUND, target.href);
}
