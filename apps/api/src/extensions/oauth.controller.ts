import { AdminOnly, type Database, Endpoint, InjectPrisma } from "@mosaic/core";
import { Extensions } from "@mosaic/extensions";
import { Controller, Get, HttpStatus, Inject, Logger, Query, Res } from "@nestjs/common";
import type { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { EXTENSIONS_PUBLIC_URL } from "./extensions.tokens.ts";
import {
  backToExtensions,
  finishMcpSignIn,
  type RedirectResponse,
  SignInCallbackSchema,
} from "./mcp-sign-in.ts";

/** a top level redirect carries the session cookie, and the state must be one this owner started */
@AdminOnly()
@SessionOnly()
@Controller("extensions/oauth")
export class ExtensionOAuthController {
  private readonly logger = new Logger("McpOAuth");

  constructor(
    private readonly extensions: Extensions,
    @InjectPrisma() private readonly prisma: Database,
    @Inject(EXTENSIONS_PUBLIC_URL) private readonly publicUrl: string,
  ) {}

  private async finish(state: string | undefined, code: string | undefined): Promise<boolean> {
    const serverId = state === undefined ? null : await this.extensions.servers.claimState(state);
    if (serverId === null || code === undefined) return false;
    try {
      return await finishMcpSignIn(this.prisma, this.extensions.servers, serverId, code);
    } catch (error: unknown) {
      this.logger.warn(
        `sign-in of ${serverId} failed: ${error instanceof Error ? error.message : ""}`,
      );
      return false;
    }
  }

  @Get("callback")
  @Endpoint({
    operationId: "completeMcpAuthorization",
    summary:
      "The return from the sign-in of an MCP server; answers with a redirect to the settings",
    status: HttpStatus.FOUND,
  })
  async callback(
    @Query({ schema: SignInCallbackSchema }) query: z.output<typeof SignInCallbackSchema>,
    @Res() response: RedirectResponse,
  ): Promise<void> {
    backToExtensions(response, this.publicUrl, await this.finish(query.state, query.code));
  }
}
