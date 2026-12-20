import { Audit, type Database, Endpoint, InjectPrisma, RequestContext } from "@mosaic/core";
import { aiUnavailableReason, readAiDisabled, writeAiDisabled } from "@mosaic/agent/ai-state";
import { cacheOf, type ModelCache } from "@mosaic/agent/model-cache";
import { AI_ROLES, type AiRole, ProviderParamsSchema, rolesFitting } from "@mosaic/ai";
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
  Put,
} from "@nestjs/common";
import { z } from "zod";
import { AiSettingsService } from "./ai-settings.service.ts";
import { AiSharedService } from "./ai-shared.service.ts";
import {
  ProviderBodySchema,
  UpdateProviderBodySchema,
  RoleBodySchema,
} from "./ai-settings.bodies.ts";
import { viewRole } from "./ai-role.ts";
import {
  AiBalanceListSchema,
  AiProviderListSchema,
  AiStatusSchema,
  AiSwitchBodySchema,
  ProviderLimitsBodySchema,
  AiProviderViewSchema,
  AiRoleListSchema,
  AiSharedSchema,
  AiRoleViewSchema,
  ModelListSchema,
  ProviderKindListSchema,
} from "./ai-settings.schemas.ts";
import { SessionOnly, TokenSection } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";
import type { AiProvider } from "@mosaic/db";

const providerView = (
  row: AiProvider,
  available: boolean,
  keyUnverified: boolean,
): z.output<typeof AiProviderViewSchema> => ({
  id: row.id,
  keyUnverified,
  kind: row.kind,
  available,
  name: row.name,
  shared: false,
  baseUrl: row.baseUrl,
  options: z.record(z.string(), z.boolean()).catch({}).parse(row.options),
  params: ProviderParamsSchema.parse(row.params),
  privateAddress: row.privateUrl === row.baseUrl,
  requestsPerMinute: row.requestsPerMinute,
  maxConcurrent: row.maxConcurrent,
  modelCount: cacheOf(row).models.length,
  modelsFetchedAt: row.modelsFetchedAt,
  modelsErrorCode: row.modelsErrorCode,
  createdAt: row.createdAt,
});

/** a connection of the administrator as another account sees it: its name, never its address or options */
const sharedProviderView = (
  row: AiProvider,
  available: boolean,
  models: number,
): z.output<typeof AiProviderViewSchema> => ({
  id: row.id,
  kind: row.kind,
  name: row.name,
  available,
  shared: true,
  baseUrl: "",
  options: {},
  params: {},
  privateAddress: false,
  requestsPerMinute: null,
  maxConcurrent: null,
  modelCount: models,
  modelsFetchedAt: null,
  modelsErrorCode: null,
  keyUnverified: false,
  createdAt: row.createdAt,
});

const modelListView = (list: ModelCache): z.output<typeof ModelListSchema> => ({
  ...list,
  models: list.models.map((model) => ({ ...model, fits: rolesFitting(model) })),
});

@TokenSection("ai")
@Controller("ai")
export class AiSettingsController {
  constructor(
    private readonly settings: AiSettingsService,
    private readonly shared: AiSharedService,
    @InjectPrisma() private readonly prisma: Database,
  ) {}

  private async view(row: AiProvider): Promise<z.output<typeof AiProviderViewSchema>> {
    const unverified = await this.settings.keyUnverified(row);
    return providerView(row, this.settings.isAvailable(row.kind), unverified);
  }

  @Get("status")
  @Endpoint({
    operationId: "getAiStatus",
    summary: "Whether a message would get an answer, and why not",
    response: AiStatusSchema,
  })
  async status(): Promise<z.output<typeof AiStatusSchema>> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: RequestContext.userId() },
    });
    return {
      enabled: !(await readAiDisabled(this.prisma, user.id)),
      reason: await aiUnavailableReason(this.prisma, user.id, user.timezone),
    };
  }

  @Audit({ action: "ai.switch", category: "ai", resourceType: "ai_switch" })
  @Put("status")
  @Endpoint({
    operationId: "setAiEnabled",
    summary: "The main switch of AI; the hub keeps working without a model",
    response: AiStatusSchema,
  })
  async switch(
    @Body({ schema: AiSwitchBodySchema }) body: z.output<typeof AiSwitchBodySchema>,
  ): Promise<z.output<typeof AiStatusSchema>> {
    await writeAiDisabled(this.prisma, RequestContext.userId(), !body.enabled);
    return this.status();
  }

  @Audit({ action: "ai.provider.limits", category: "ai", resourceType: "ai_provider" })
  @SessionOnly()
  @Patch("providers/:id")
  @Endpoint({
    operationId: "setAiProviderLimits",
    summary: "How much a connection may ask at once",
    response: AiProviderViewSchema,
  })
  async limits(
    @Param("id", { schema: idParam }) providerId: string,
    @Body({ schema: ProviderLimitsBodySchema }) body: z.output<typeof ProviderLimitsBodySchema>,
  ): Promise<z.output<typeof AiProviderViewSchema>> {
    const row = await this.settings.setLimits(providerId, body);
    return this.view(row);
  }

  @Get("provider-kinds")
  @Endpoint({
    operationId: "listAiProviderKinds",
    summary: "Provider kinds this hub can connect: the core ones and those modules add",
    response: ProviderKindListSchema,
  })
  kinds(): z.output<typeof ProviderKindListSchema> {
    return { kinds: this.settings.kinds() };
  }

  @SessionOnly()
  @Get("balances")
  @Endpoint({
    operationId: "listAiBalances",
    summary: "What is left at the providers that report a balance",
    response: AiBalanceListSchema,
  })
  async balances(): Promise<z.output<typeof AiBalanceListSchema>> {
    return { balances: await this.settings.balances() };
  }

  @SessionOnly()
  @Get("providers")
  @Endpoint({
    operationId: "listAiProviders",
    summary: "Connected AI providers; keys never leave the server",
    response: AiProviderListSchema,
  })
  async providers(): Promise<z.output<typeof AiProviderListSchema>> {
    const rows = await this.settings.listProviders();
    const offered = (await this.shared.providers()).map(({ provider, models }) =>
      sharedProviderView(provider, this.settings.isAvailable(provider.kind), models.length),
    );
    return { providers: [...(await Promise.all(rows.map((row) => this.view(row)))), ...offered] };
  }

  @Audit({ action: "ai.provider.create", category: "ai", resourceType: "ai_provider" })
  @SessionOnly()
  @Post("providers")
  @Endpoint({
    operationId: "createAiProvider",
    summary: "Connect an AI provider",
    response: AiProviderViewSchema,
  })
  async create(
    @Body({ schema: ProviderBodySchema }) body: z.output<typeof ProviderBodySchema>,
  ): Promise<z.output<typeof AiProviderViewSchema>> {
    const created = await this.settings.createProvider(body);
    return this.view(created);
  }

  @Audit({ action: "ai.provider.update", category: "ai", resourceType: "ai_provider" })
  @SessionOnly()
  @Put("providers/:id")
  @Endpoint({
    operationId: "updateAiProvider",
    summary: "Change a connection; a new key or address the provider refuses is not saved",
    response: AiProviderViewSchema,
  })
  async change(
    @Param("id", { schema: idParam }) providerId: string,
    @Body({ schema: UpdateProviderBodySchema }) body: z.output<typeof UpdateProviderBodySchema>,
  ): Promise<z.output<typeof AiProviderViewSchema>> {
    const row = await this.settings.updateProvider(providerId, body);
    return this.view(row);
  }

  @Audit({ action: "ai.provider.delete", category: "ai", resourceType: "ai_provider" })
  @SessionOnly()
  @Delete("providers/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "deleteAiProvider",
    summary: "Disconnect a provider and the roles it served",
    status: HttpStatus.NO_CONTENT,
  })
  remove(@Param("id", { schema: idParam }) providerId: string): Promise<void> {
    return this.settings.deleteProvider(providerId);
  }

  @SessionOnly()
  @Get("providers/:id/models")
  @Endpoint({
    operationId: "listAiModels",
    summary: "Models of a provider with the capabilities it reports",
    response: ModelListSchema,
  })
  async models(
    @Param("id", { schema: idParam }) providerId: string,
  ): Promise<z.output<typeof ModelListSchema>> {
    return modelListView(await this.settings.models(providerId));
  }

  @Audit({ action: "ai.provider.models", category: "ai", resourceType: "ai_provider" })
  @SessionOnly()
  @Post("providers/:id/models/refresh")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "refreshAiModels",
    summary: "Ask the provider for its models again; a failure keeps the stored list",
    response: ModelListSchema,
  })
  async refresh(
    @Param("id", { schema: idParam }) providerId: string,
  ): Promise<z.output<typeof ModelListSchema>> {
    return modelListView(await this.settings.refreshModels(providerId));
  }

  @SessionOnly()
  @Get("shared")
  @Endpoint({
    operationId: "getAiShared",
    summary:
      "The models of the administrator offered to this account, its monthly cap and spending",
    response: AiSharedSchema,
  })
  async offers(): Promise<z.output<typeof AiSharedSchema>> {
    const { monthlyRub, spentRub, offers } = await this.shared.summary();
    return {
      monthlyRub,
      spentRub,
      offers: offers.map(({ role, provider, model }) => ({
        role,
        providerId: provider.id,
        providerName: provider.name,
        model,
      })),
    };
  }

  @Get("roles")
  @Endpoint({
    operationId: "listAiRoles",
    summary: "Which model answers for each role",
    response: AiRoleListSchema,
  })
  async roles(): Promise<z.output<typeof AiRoleListSchema>> {
    return { roles: (await this.settings.roles()).map((row) => viewRole(row)).map(narrowRole) };
  }

  @Audit({ action: "ai.role.assign", category: "ai", resourceType: "ai_role" })
  @Put("roles/:role")
  @Endpoint({
    operationId: "setAiRole",
    summary: "Choose the model of a role; capability switches by hand win over detection",
    response: AiRoleViewSchema,
  })
  async setRole(
    @Param("role", { schema: z.enum(AI_ROLES) }) role: AiRole,
    @Body({ schema: RoleBodySchema }) body: z.output<typeof RoleBodySchema>,
  ): Promise<z.output<typeof AiRoleViewSchema>> {
    return narrowRole(viewRole(await this.settings.setRole(role, body)));
  }
}

const narrowRole = (view: ReturnType<typeof viewRole>): z.output<typeof AiRoleViewSchema> =>
  AiRoleViewSchema.parse(view);
