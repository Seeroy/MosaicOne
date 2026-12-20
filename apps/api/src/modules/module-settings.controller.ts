import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  Endpoint,
  InjectPrisma,
  RequestContext,
  SecretBox,
} from "@mosaic/core";
import { manifestOf, ModuleManager, readSettingsForm, saveSettings } from "@mosaic/module-runtime";
import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Put } from "@nestjs/common";
import { z } from "zod";
import { SlugSchema } from "./module-packages.schemas.ts";
import { settingsReader } from "./settings-reader.ts";
import { SessionOnly } from "../auth/token-scope.ts";

export const SETTINGS_BOX = Symbol("SETTINGS_BOX");

const Value = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]);

const FormSchema = z
  .object({
    fields: z.array(
      z.object({
        key: z.string(),
        type: z.enum([
          "string",
          "number",
          "boolean",
          "time",
          "cron",
          "secret",
          "select",
          "multiselect",
        ]),
        label: z.object({ ru: z.string(), en: z.string() }),
        /** whose value it is; `instance` fields reach the administrator alone */
        scope: z.enum(["user", "instance"]),
        /** the choices of select and multiselect */
        options: z.array(
          z.object({ value: z.string(), label: z.object({ ru: z.string(), en: z.string() }) }),
        ),
        /** the stored value or the default; always null for a secret */
        value: Value.nullable(),
        /** a value is saved; a secret is never sent back */
        set: z.boolean(),
      }),
    ),
  })
  .meta({ id: "ModuleSettingsForm" });

const SaveSchema = z
  .object({
    /** only the keys that change; null forgets the saved value */
    values: z.record(z.string(), Value.nullable()),
  })
  .meta({ id: "SaveModuleSettings" });

@SessionOnly()
@Controller("modules/packages/:slug/settings")
export class ModuleSettingsController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @Inject(SETTINGS_BOX) private readonly box: SecretBox,
    private readonly modules: ModuleManager,
  ) {}

  private async manifest(slug: string): Promise<ReturnType<typeof manifestOf>> {
    // a script with an API key neither reads the setup of a module nor plants a secret in it
    if (RequestContext.current()?.tokenId) throw new AppError(CommonErrors.FORBIDDEN);
    const row = await this.prisma.modulePackage.findUnique({ where: { slug } });
    if (!row) throw new AppError(CommonErrors.NOT_FOUND);
    await this.modules.admitted(RequestContext.userId(), slug);
    return manifestOf(row);
  }

  @Get()
  @Endpoint({
    operationId: "getModuleSettings",
    summary: "The settings form of a module; secrets only say whether they are set",
    response: FormSchema,
  })
  async read(
    @Param("slug", { schema: SlugSchema }) slug: string,
  ): Promise<z.output<typeof FormSchema>> {
    const manifest = await this.manifest(slug);
    return { fields: await readSettingsForm(this.prisma, slug, manifest, settingsReader()) };
  }

  @Audit({ action: "module.settings", category: "module", resourceType: "module_package" })
  @Put()
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "saveModuleSettings",
    summary: "Save settings and secrets of a module; nothing is written unless every value fits",
    response: FormSchema,
    status: HttpStatus.OK,
  })
  async save(
    @Param("slug", { schema: SlugSchema }) slug: string,
    @Body({ schema: SaveSchema }) body: z.output<typeof SaveSchema>,
  ): Promise<z.output<typeof FormSchema>> {
    const manifest = await this.manifest(slug);
    const reader = settingsReader();
    const outcome = await saveSettings(this.prisma, this.box, slug, manifest, reader, body.values);
    if (!outcome.saved) {
      throw new AppError(CommonErrors.VALIDATION_FAILED, {
        errors: outcome.problems.map(({ key, message }) => ({ path: `values.${key}`, message })),
      });
    }
    // the names only: a value may be a secret or something private
    RequestContext.auditNote({
      moduleId: slug,
      resourceName: slug,
      details: { changed: outcome.changed },
    });
    return { fields: await readSettingsForm(this.prisma, slug, manifest, reader) };
  }
}
