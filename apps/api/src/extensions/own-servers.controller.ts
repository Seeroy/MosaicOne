import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  Endpoint,
  InjectPrisma,
  RequestContext,
  requireRight,
  rightRefusal,
} from "@mosaic/core";
import { ExtensionErrors, Extensions, type McpServers } from "@mosaic/extensions";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Logger,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";
import { AddServerSchema } from "./add-server.schema.ts";
import {
  AuthorizationSchema,
  ChangeServerSchema,
  McpRegistrySchema,
  McpServerSchema,
  OwnServerListSchema,
  SearchQuerySchema,
} from "./extensions.schemas.ts";
import { EXTENSIONS_PUBLIC_URL } from "./extensions.tokens.ts";
import { noteServer } from "./server-note.ts";
import {
  backToExtensions,
  finishMcpSignIn,
  type RedirectResponse,
  SignInCallbackSchema,
} from "./mcp-sign-in.ts";

/** The remote MCP servers of any account that may connect them; what runs on this machine stays elsewhere (ADR-0077) */
@SessionOnly()
@Controller("mcp")
export class OwnServersController {
  private readonly logger = new Logger("McpOAuth");

  constructor(
    private readonly extensions: Extensions,
    @InjectPrisma() private readonly prisma: Database,
    @Inject(EXTENSIONS_PUBLIC_URL) private readonly publicUrl: string,
  ) {}

  /** for what connects or changes a server: refused without the right */
  private async servers(): Promise<McpServers> {
    const found = await this.extensions.serversFor(RequestContext.userId());
    if (!found) throw rightRefusal("remoteMcp");
    return found;
  }

  private own(): Promise<McpServers> {
    return this.extensions.ownServers(RequestContext.userId());
  }

  @Get("servers")
  @Endpoint({
    operationId: "listOwnMcpServers",
    summary: "The MCP servers of this account, and whether it may connect them",
    response: OwnServerListSchema,
  })
  async list(): Promise<z.output<typeof OwnServerListSchema>> {
    const userId = RequestContext.userId();
    const allowed = (await this.extensions.serversFor(userId)) !== null;
    return { allowed, servers: await (await this.own()).list() };
  }

  @Get("registry")
  @Endpoint({
    operationId: "searchOwnMcpRegistry",
    summary: "Servers of the official MCP Registry, for an account that may connect them",
    response: McpRegistrySchema,
    errors: [ExtensionErrors.MCP_REGISTRY_UNAVAILABLE],
  })
  async registry(
    @Query({ schema: SearchQuerySchema }) query: z.output<typeof SearchQuerySchema>,
  ): Promise<z.output<typeof McpRegistrySchema>> {
    await requireRight(this.prisma, RequestContext.userId(), "remoteMcp");
    return this.extensions.registry.search(query.q, query.cursor);
  }

  @Audit({ action: "extensions.mcp.add", category: "extensions", resourceType: "mcp_server" })
  @Post("servers")
  @HttpCode(HttpStatus.ACCEPTED)
  @Endpoint({
    operationId: "addOwnMcpServer",
    summary: "Add a remote MCP server of one's own and queue its first check",
    response: McpServerSchema,
    status: HttpStatus.ACCEPTED,
    errors: [
      CommonErrors.NOT_FOUND,
      ExtensionErrors.MCP_ADDRESS_REJECTED,
      ExtensionErrors.MCP_ONLY_REMOTE_ALLOWED,
      ExtensionErrors.MCP_REGISTRY_UNAVAILABLE,
      ExtensionErrors.EXTENSION_LIMIT,
    ],
  })
  async add(
    @Body({ schema: AddServerSchema }) body: z.output<typeof AddServerSchema>,
  ): Promise<z.output<typeof McpServerSchema>> {
    const view = await (await this.servers()).add(body.source, body.values);
    return noteServer(view, { source: body.source.kind, transport: view.transport });
  }

  @Audit({ action: "extensions.mcp.change", category: "extensions", resourceType: "mcp_server" })
  @Patch("servers/:id")
  @Endpoint({
    operationId: "changeOwnMcpServer",
    summary: "Switch a server on or off, choose whether writes ask first, fill in its keys",
    response: McpServerSchema,
    errors: [CommonErrors.NOT_FOUND],
  })
  async change(
    @Param("id", { schema: idParam }) serverId: string,
    @Body({ schema: ChangeServerSchema }) body: z.output<typeof ChangeServerSchema>,
  ): Promise<z.output<typeof McpServerSchema>> {
    const view = await (await this.servers()).change(serverId, body);
    return noteServer(view, {
      enabled: view.enabled,
      askBeforeWrite: view.askBeforeWrite,
      keys: Object.keys(body.values ?? {}),
    });
  }

  @Audit({ action: "extensions.mcp.check", category: "extensions", resourceType: "mcp_server" })
  @Post("servers/:id/check")
  @HttpCode(HttpStatus.ACCEPTED)
  @Endpoint({
    operationId: "checkOwnMcpServer",
    summary: "Queue a new connection to a server",
    response: McpServerSchema,
    status: HttpStatus.ACCEPTED,
    errors: [CommonErrors.NOT_FOUND],
  })
  async check(
    @Param("id", { schema: idParam }) serverId: string,
  ): Promise<z.output<typeof McpServerSchema>> {
    return noteServer(await (await this.servers()).requestCheck(serverId));
  }

  @Audit({ action: "extensions.mcp.update", category: "extensions", resourceType: "mcp_server" })
  @Post("servers/:id/update")
  @HttpCode(HttpStatus.ACCEPTED)
  @Endpoint({
    operationId: "updateOwnMcpServer",
    summary: "Take the latest version of a server from the registry and queue its check",
    response: McpServerSchema,
    status: HttpStatus.ACCEPTED,
    errors: [
      CommonErrors.NOT_FOUND,
      ExtensionErrors.MCP_ONLY_REMOTE_ALLOWED,
      ExtensionErrors.MCP_ADDRESS_REJECTED,
      ExtensionErrors.MCP_REGISTRY_UNAVAILABLE,
    ],
  })
  async update(
    @Param("id", { schema: idParam }) serverId: string,
  ): Promise<z.output<typeof McpServerSchema>> {
    const view = await (await this.servers()).update(serverId);
    return noteServer(view, { version: view.version ?? "" });
  }

  @Audit({ action: "extensions.mcp.authorize", category: "extensions", resourceType: "mcp_server" })
  @Post("servers/:id/authorize")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "authorizeOwnMcpServer",
    summary: "Start the sign-in of a remote server through its OAuth",
    response: AuthorizationSchema,
    status: HttpStatus.OK,
    errors: [CommonErrors.NOT_FOUND, CommonErrors.BAD_REQUEST, ExtensionErrors.MCP_OAUTH_FAILED],
  })
  async authorize(
    @Param("id", { schema: idParam }) serverId: string,
  ): Promise<z.output<typeof AuthorizationSchema>> {
    return (await this.servers()).authorize(serverId);
  }

  @Audit({ action: "extensions.mcp.remove", category: "extensions", resourceType: "mcp_server" })
  @Delete("servers/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "removeOwnMcpServer",
    summary: "Disconnect a server and forget its keys",
    status: HttpStatus.NO_CONTENT,
    errors: [CommonErrors.NOT_FOUND],
  })
  async remove(@Param("id", { schema: idParam }) serverId: string): Promise<void> {
    noteServer(await (await this.own()).remove(serverId));
  }

  @Get("oauth/callback")
  @Endpoint({
    operationId: "completeOwnMcpAuthorization",
    summary: "The return from the sign-in of an own MCP server; redirects to the settings",
    status: HttpStatus.FOUND,
  })
  async callback(
    @Query({ schema: SignInCallbackSchema }) query: z.output<typeof SignInCallbackSchema>,
    @Res() response: RedirectResponse,
  ): Promise<void> {
    backToExtensions(response, this.publicUrl, await this.finish(query.state, query.code));
  }

  private async finish(state: string | undefined, code: string | undefined): Promise<boolean> {
    try {
      const servers = await this.servers();
      const serverId = state === undefined ? null : await servers.claimState(state);
      if (serverId === null || code === undefined) return false;
      return await finishMcpSignIn(this.prisma, servers, serverId, code);
    } catch (error: unknown) {
      const reason = error instanceof AppError ? error.code : String(error);
      this.logger.warn(`sign-in of an own server failed: ${reason}`);
      return false;
    }
  }
}
