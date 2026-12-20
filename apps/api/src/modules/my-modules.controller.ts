import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  Endpoint,
  InjectPrisma,
  loadModuleScope,
  moduleStates,
  type ModuleState,
  RequestContext,
  RightsErrors,
  setModuleSwitch,
} from "@mosaic/core";
import { manifestOf } from "@mosaic/module-runtime";
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Put } from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { BotService } from "../telegram/bot.service.ts";
import { SlugSchema } from "./module-packages.schemas.ts";

const Localized = z.object({ ru: z.string(), en: z.string() });

const MyModuleSchema = z
  .object({
    slug: z.string(),
    name: Localized,
    description: Localized,
    tile: z.object({ color: z.string(), icon: z.string() }),
    /** `denied`: the administrator has not given it to this account */
    state: z.enum(["on", "off", "denied"]),
  })
  .meta({ id: "MyModule" });

const MyModuleListSchema = z
  .object({ modules: z.array(MyModuleSchema) })
  .meta({ id: "MyModuleList" });

const SwitchSchema = z.object({ on: z.boolean() }).meta({ id: "SwitchMyModule" });

/** Which of the installed packages work for the account that asks, and its own switch (ADR-0077) */
@SessionOnly()
@Controller("modules/mine")
export class MyModulesController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly bot: BotService,
  ) {}

  @Get()
  @Endpoint({
    operationId: "listMyModules",
    summary: "Installed modules and what each is to this account",
    response: MyModuleListSchema,
  })
  async list(): Promise<z.output<typeof MyModuleListSchema>> {
    const states = await moduleStates(this.prisma, RequestContext.userId());
    const rows = await this.prisma.modulePackage.findMany({
      where: { status: "active" },
      orderBy: { slug: "asc" },
    });
    return {
      modules: rows.map((row) => {
        const manifest = manifestOf(row);
        return {
          slug: row.slug,
          name: manifest.name,
          description: manifest.description,
          tile: manifest.tile,
          state: states.get(row.slug) ?? "denied",
        };
      }),
    };
  }

  @Audit({ action: "module.switch", category: "module", resourceType: "module_package" })
  @Put(":slug")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "switchMyModule",
    summary: "Switch a module on or off for this account alone",
    status: HttpStatus.OK,
    response: MyModuleListSchema,
    errors: [CommonErrors.NOT_FOUND, CommonErrors.CONFLICT, RightsErrors.MODULE_NOT_ALLOWED],
  })
  async switch(
    @Param("slug", { schema: SlugSchema }) slug: string,
    @Body({ schema: SwitchSchema }) body: z.output<typeof SwitchSchema>,
  ): Promise<z.output<typeof MyModuleListSchema>> {
    // the administrator switches a package off for the whole hub, on the screen of packages
    if (RequestContext.current()?.administrator === true) throw new AppError(CommonErrors.CONFLICT);
    const userId = RequestContext.userId();
    const state: ModuleState | undefined = (await moduleStates(this.prisma, userId)).get(slug);
    if (state === undefined) throw new AppError(CommonErrors.NOT_FOUND);
    if (state === "denied") throw new AppError(RightsErrors.MODULE_NOT_ALLOWED);
    await setModuleSwitch(this.prisma, userId, slug, body.on);
    RequestContext.auditNote({ resourceName: slug, moduleId: slug, details: { on: body.on } });
    // the rest of this request already sees the new answer
    await loadModuleScope(this.prisma);
    await this.bot.refreshCommands(userId);
    return this.list();
  }
}
