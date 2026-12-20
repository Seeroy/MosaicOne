import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  Endpoint,
  hashToken,
  InjectPrisma,
  newToken,
  RequestContext,
  requireRight,
} from "@mosaic/core";
import { StepUp } from "../security/step-up.decorator.ts";
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from "@nestjs/common";
import { z } from "zod";
import {
  permissionsOf,
  refusedSections,
  SECTION_RULES,
  TOKEN_LEVELS,
  TOKEN_SECTIONS,
} from "../auth/token-scope.ts";
import { SessionOnly } from "../auth/token-scope.ts";
import type { ApiToken } from "@mosaic/db";

const SectionId = z.enum(TOKEN_SECTIONS);
const Level = z.enum(TOKEN_LEVELS);
const PermissionsSchema = z.partialRecord(SectionId, Level);

const SectionListSchema = z
  .object({
    sections: z.array(
      z.object({
        id: SectionId,
        /** the columns the server really checks for this section */
        levels: z.array(Level),
        dangerous: z.array(Level),
        /** not available to a token limited to some modules */
        allModulesOnly: z.boolean(),
        /** what else a token needs for each level */
        requires: z.array(
          z.object({
            level: Level,
            needs: z.array(z.object({ section: SectionId, level: Level })),
          }),
        ),
      }),
    ),
  })
  .meta({ id: "ApiTokenSectionList" });

const TokenViewSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    /** the first characters, enough to tell tokens apart and not to use one */
    prefix: z.string(),
    permissions: PermissionsSchema,
    modules: z.array(z.string()),
    mcp: z.boolean(),
    expiresAt: z.date().nullable(),
    lastUsedAt: z.date().nullable(),
    lastIp: z.string().nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "ApiToken" });

const TokenListSchema = z.object({ tokens: z.array(TokenViewSchema) }).meta({ id: "ApiTokenList" });

const CreateBodySchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    /** section to level; what is not named is not granted */
    permissions: PermissionsSchema,
    modules: z
      .array(z.string().regex(/^[a-z][a-z0-9-]*$/))
      .max(50)
      .default([]),
    mcp: z.boolean().default(false),
    expiresInDays: z.number().int().min(1).max(365).nullable().default(null),
  })
  .meta({ id: "CreateApiToken" });

const CreatedSchema = z
  .object({
    token: TokenViewSchema,
    /** the secret itself: shown here once and never again */
    secret: z.string(),
  })
  .meta({ id: "CreatedApiToken" });

const toView = (row: ApiToken): z.output<typeof TokenViewSchema> => ({
  id: row.id,
  name: row.name,
  prefix: row.prefix,
  permissions: permissionsOf(row.permissions),
  modules: row.modules,
  mcp: row.mcp,
  expiresAt: row.expiresAt,
  lastUsedAt: row.lastUsedAt,
  lastIp: row.lastIp,
  createdAt: row.createdAt,
});

/** browser session only: a token cannot create or revoke tokens */
@SessionOnly()
@Controller("tokens")
export class TokensController {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  private sessionOnly(): void {
    if (RequestContext.current()?.tokenId) throw new AppError(CommonErrors.FORBIDDEN);
  }

  @Get("sections")
  @Endpoint({
    operationId: "listApiTokenSections",
    summary: "The sections a token can be granted, their levels and what each needs",
    response: SectionListSchema,
  })
  sections(): z.output<typeof SectionListSchema> {
    return {
      sections: TOKEN_SECTIONS.map((id) => {
        const rule = SECTION_RULES[id];
        return {
          id,
          levels: [...rule.levels],
          dangerous: [...rule.dangerous],
          allModulesOnly: rule.allModulesOnly,
          requires: rule.levels.map((level) => ({
            level,
            needs: rule.requires(level).map(([section, needed]) => ({ section, level: needed })),
          })),
        };
      }),
    };
  }

  @Get()
  @Endpoint({
    operationId: "listApiTokens",
    summary: "Active API tokens",
    response: TokenListSchema,
  })
  async list(): Promise<z.output<typeof TokenListSchema>> {
    this.sessionOnly();
    const rows = await this.prisma.apiToken.findMany({
      where: { revokedAt: null },
      orderBy: { createdAt: "desc" },
    });
    return { tokens: rows.map(toView) };
  }

  @StepUp()
  @Audit({ action: "token.create", category: "token", resourceType: "api_token" })
  @Post()
  @Endpoint({
    operationId: "createApiToken",
    summary: "Create a token; the secret is in this answer only",
    response: CreatedSchema,
    status: HttpStatus.CREATED,
  })
  async create(
    @Body({ schema: CreateBodySchema }) body: z.output<typeof CreateBodySchema>,
  ): Promise<z.output<typeof CreatedSchema>> {
    this.sessionOnly();
    await requireRight(this.prisma, RequestContext.userId(), "apiTokens");
    const refused = refusedSections(body);
    if (refused.length > 0 || Object.keys(body.permissions).length === 0) {
      throw new AppError(CommonErrors.VALIDATION_FAILED, {
        errors: (refused.length > 0 ? refused : [""]).map((section) => ({
          path: section === "" ? "permissions" : `permissions.${section}`,
          message: "the token could not use this grant",
        })),
      });
    }
    const secret = `mo_${newToken()}`;
    const row = await this.prisma.apiToken.create({
      data: {
        userId: RequestContext.userId(),
        name: body.name,
        prefix: secret.slice(0, 11),
        tokenHash: hashToken(secret),
        permissions: body.permissions,
        modules: body.modules,
        mcp: body.mcp,
        expiresAt:
          body.expiresInDays === null
            ? null
            : new Date(Date.now() + body.expiresInDays * 86_400_000),
      },
    });
    RequestContext.auditNote({
      resourceId: row.id,
      resourceName: row.name,
      details: { permissions: body.permissions, modules: body.modules, mcp: body.mcp },
    });
    return { token: toView(row), secret };
  }

  @Audit({ action: "token.revoke", category: "token", resourceType: "api_token" })
  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "revokeApiToken",
    summary: "Revoke a token; it stops working at once",
    status: HttpStatus.NO_CONTENT,
  })
  async revoke(@Param("id", { schema: z.uuid() }) id: string): Promise<void> {
    this.sessionOnly();
    const result = await this.prisma.apiToken.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) throw new AppError(CommonErrors.NOT_FOUND);
  }
}
