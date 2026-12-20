import {
  AdminOnly,
  Audit,
  CommonErrors,
  type Database,
  Endpoint,
  InjectPrisma,
  RequestContext,
} from "@mosaic/core";
import {
  ExtensionErrors,
  extensionCalls,
  Extensions,
  type SkillInput,
  type SkillView,
} from "@mosaic/extensions";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import {
  AgentSkillSchema,
  AuthorizationSchema,
  ChangeServerSchema,
  ChangeSkillSchema,
  ExtensionJournalSchema,
  ExtensionListSchema,
  InstallSkillSchema,
  McpRegistrySchema,
  McpServerSchema,
  SearchQuerySchema,
  SkillCatalogSchema,
} from "./extensions.schemas.ts";
import { idParam } from "../http/params.ts";
import { AddServerSchema } from "./add-server.schema.ts";
import { noteServer } from "./server-note.ts";

const skillInput = (source: z.output<typeof InstallSkillSchema>["source"]): SkillInput =>
  source.kind === "upload"
    ? { kind: "upload", filename: source.filename, content: Buffer.from(source.content, "base64") }
    : source;

type Details = Record<string, string | boolean | null | string[]>;

function noted(subject: { id: string }, name: string, details?: Details): void {
  RequestContext.auditNote({
    resourceId: subject.id,
    resourceName: name,
    ...(details && { details }),
  });
}

/** browser session only: what is connected here runs on this machine or gets the owner's data (ADR-0030) */
@AdminOnly()
@SessionOnly()
@Controller("extensions")
export class ExtensionsController {
  constructor(
    private readonly extensions: Extensions,
    @InjectPrisma() private readonly prisma: Database,
  ) {}

  private skill(view: SkillView, details?: Details): SkillView {
    noted(view, view.name, details);
    return view;
  }

  @Get()
  @Endpoint({
    operationId: "listExtensions",
    summary: "The installed skills and the connected MCP servers with their tools",
    response: ExtensionListSchema,
  })
  async list(): Promise<z.output<typeof ExtensionListSchema>> {
    const [skills, servers] = await Promise.all([
      this.extensions.skills.list(),
      this.extensions.servers.list(),
    ]);
    return { skills, servers };
  }

  @Get("catalog")
  @Endpoint({
    operationId: "searchSkillCatalog",
    summary: "Skills of the known catalogs that mention the words of the query",
    response: SkillCatalogSchema,
    errors: [ExtensionErrors.SKILL_SOURCE_UNAVAILABLE],
  })
  async catalog(
    @Query({ schema: SearchQuerySchema }) query: z.output<typeof SearchQuerySchema>,
  ): Promise<z.output<typeof SkillCatalogSchema>> {
    return this.extensions.sources.catalog(query.q);
  }

  @Get("registry")
  @Endpoint({
    operationId: "searchMcpRegistry",
    summary: "Active latest servers of the official MCP Registry whose name matches the query",
    response: McpRegistrySchema,
    errors: [ExtensionErrors.MCP_REGISTRY_UNAVAILABLE],
  })
  async registry(
    @Query({ schema: SearchQuerySchema }) query: z.output<typeof SearchQuerySchema>,
  ): Promise<z.output<typeof McpRegistrySchema>> {
    return this.extensions.registry.search(query.q, query.cursor);
  }

  @Get("journal")
  @Endpoint({
    operationId: "listExtensionCalls",
    summary: "The latest calls the agent made to extensions, newest first",
    response: ExtensionJournalSchema,
  })
  async journal(): Promise<z.output<typeof ExtensionJournalSchema>> {
    return { calls: await extensionCalls(this.prisma) };
  }

  @Audit({ action: "extensions.skill.install", category: "extensions", resourceType: "skill" })
  @Post("skills")
  @Endpoint({
    operationId: "installSkill",
    summary:
      "Install a skill from the catalog, by address or from a file; the same name is replaced",
    response: AgentSkillSchema,
    status: HttpStatus.CREATED,
    errors: [
      ExtensionErrors.SKILL_INVALID,
      ExtensionErrors.SKILL_TOO_LARGE,
      ExtensionErrors.SKILL_SOURCE_UNAVAILABLE,
      ExtensionErrors.EXTENSION_LIMIT,
    ],
  })
  async installSkill(
    @Body({ schema: InstallSkillSchema }) body: z.output<typeof InstallSkillSchema>,
  ): Promise<z.output<typeof AgentSkillSchema>> {
    const view = await this.extensions.skills.install(skillInput(body.source));
    return this.skill(view, { source: view.source.kind });
  }

  @Audit({ action: "extensions.skill.change", category: "extensions", resourceType: "skill" })
  @Patch("skills/:id")
  @Endpoint({
    operationId: "changeSkill",
    summary: "Switch a skill on or off and fill in its keys",
    response: AgentSkillSchema,
    errors: [CommonErrors.NOT_FOUND],
  })
  async changeSkill(
    @Param("id", { schema: idParam }) skillId: string,
    @Body({ schema: ChangeSkillSchema }) body: z.output<typeof ChangeSkillSchema>,
  ): Promise<z.output<typeof AgentSkillSchema>> {
    const view = await this.extensions.skills.change(skillId, body);
    // the names of the keys only, never what was typed
    return this.skill(view, { enabled: view.enabled, keys: Object.keys(body.values ?? {}) });
  }

  @Audit({ action: "extensions.skill.update", category: "extensions", resourceType: "skill" })
  @Post("skills/:id/update")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "updateSkill",
    summary: "Download a skill again from where it came from",
    response: AgentSkillSchema,
    status: HttpStatus.OK,
    errors: [
      CommonErrors.NOT_FOUND,
      ExtensionErrors.SKILL_NOT_UPDATABLE,
      ExtensionErrors.SKILL_INVALID,
      ExtensionErrors.SKILL_SOURCE_UNAVAILABLE,
    ],
  })
  async updateSkill(
    @Param("id", { schema: idParam }) skillId: string,
  ): Promise<z.output<typeof AgentSkillSchema>> {
    return this.skill(await this.extensions.skills.update(skillId));
  }

  @Audit({ action: "extensions.skill.remove", category: "extensions", resourceType: "skill" })
  @Delete("skills/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "removeSkill",
    summary: "Delete a skill with its files and keys",
    status: HttpStatus.NO_CONTENT,
    errors: [CommonErrors.NOT_FOUND],
  })
  async removeSkill(@Param("id", { schema: idParam }) skillId: string): Promise<void> {
    this.skill(await this.extensions.skills.remove(skillId));
  }

  @Audit({ action: "extensions.mcp.add", category: "extensions", resourceType: "mcp_server" })
  @Post("servers")
  @HttpCode(HttpStatus.ACCEPTED)
  @Endpoint({
    operationId: "addMcpServer",
    summary:
      "Add an MCP server and queue its first check; answers at once with its id, the outcome appears in the list",
    response: McpServerSchema,
    status: HttpStatus.ACCEPTED,
    errors: [
      CommonErrors.NOT_FOUND,
      ExtensionErrors.MCP_ADDRESS_REJECTED,
      ExtensionErrors.MCP_NOT_RUNNABLE,
      ExtensionErrors.MCP_REGISTRY_UNAVAILABLE,
      ExtensionErrors.EXTENSION_RUNTIME_MISSING,
      ExtensionErrors.EXTENSION_LIMIT,
    ],
  })
  async addServer(
    @Body({ schema: AddServerSchema }) body: z.output<typeof AddServerSchema>,
  ): Promise<z.output<typeof McpServerSchema>> {
    const view = await this.extensions.servers.add(body.source, body.values);
    return noteServer(view, { source: body.source.kind, transport: view.transport });
  }

  @Audit({ action: "extensions.mcp.change", category: "extensions", resourceType: "mcp_server" })
  @Patch("servers/:id")
  @Endpoint({
    operationId: "changeMcpServer",
    summary: "Switch a server on or off, choose whether writes ask first, fill in its keys",
    response: McpServerSchema,
    errors: [CommonErrors.NOT_FOUND, ExtensionErrors.EXTENSION_RUNTIME_MISSING],
  })
  async changeServer(
    @Param("id", { schema: idParam }) serverId: string,
    @Body({ schema: ChangeServerSchema }) body: z.output<typeof ChangeServerSchema>,
  ): Promise<z.output<typeof McpServerSchema>> {
    const view = await this.extensions.servers.change(serverId, body);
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
    operationId: "checkMcpServer",
    summary: "Queue a new connection to a server; its status and tools change when the check ends",
    response: McpServerSchema,
    status: HttpStatus.ACCEPTED,
    errors: [CommonErrors.NOT_FOUND, ExtensionErrors.EXTENSION_RUNTIME_MISSING],
  })
  async checkServer(
    @Param("id", { schema: idParam }) serverId: string,
  ): Promise<z.output<typeof McpServerSchema>> {
    return noteServer(await this.extensions.servers.requestCheck(serverId));
  }

  @Audit({ action: "extensions.mcp.update", category: "extensions", resourceType: "mcp_server" })
  @Post("servers/:id/update")
  @HttpCode(HttpStatus.ACCEPTED)
  @Endpoint({
    operationId: "updateMcpServer",
    summary:
      "Take the latest version of a server from the registry, keeping its keys, and queue its check",
    response: McpServerSchema,
    status: HttpStatus.ACCEPTED,
    errors: [
      CommonErrors.NOT_FOUND,
      ExtensionErrors.MCP_NOT_RUNNABLE,
      ExtensionErrors.MCP_ADDRESS_REJECTED,
      ExtensionErrors.MCP_REGISTRY_UNAVAILABLE,
      ExtensionErrors.EXTENSION_RUNTIME_MISSING,
    ],
  })
  async updateServer(
    @Param("id", { schema: idParam }) serverId: string,
  ): Promise<z.output<typeof McpServerSchema>> {
    const view = await this.extensions.servers.update(serverId);
    return noteServer(view, { version: view.version });
  }

  @Audit({ action: "extensions.mcp.authorize", category: "extensions", resourceType: "mcp_server" })
  @Post("servers/:id/authorize")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "authorizeMcpServer",
    summary: "Start the sign-in of a remote server through its OAuth",
    response: AuthorizationSchema,
    status: HttpStatus.OK,
    errors: [CommonErrors.NOT_FOUND, CommonErrors.BAD_REQUEST, ExtensionErrors.MCP_OAUTH_FAILED],
  })
  async authorizeServer(
    @Param("id", { schema: idParam }) serverId: string,
  ): Promise<z.output<typeof AuthorizationSchema>> {
    return this.extensions.servers.authorize(serverId);
  }

  @Audit({ action: "extensions.mcp.remove", category: "extensions", resourceType: "mcp_server" })
  @Delete("servers/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "removeMcpServer",
    summary: "Disconnect a server and forget its keys",
    status: HttpStatus.NO_CONTENT,
    errors: [CommonErrors.NOT_FOUND],
  })
  async removeServer(@Param("id", { schema: idParam }) serverId: string): Promise<void> {
    noteServer(await this.extensions.servers.remove(serverId));
  }
}
