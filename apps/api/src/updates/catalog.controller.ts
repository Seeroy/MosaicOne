import { AdminOnly, AppError, Audit, CommonErrors, Endpoint, redact } from "@mosaic/core";
import {
  type CatalogAnswer,
  catalogEntries,
  ModuleCatalog,
  pulledModules,
  RemoteFailure,
} from "@mosaic/instance";
import { ModulePackages } from "@mosaic/module-runtime";
import { Controller, Get, HttpCode, HttpStatus, Param, Post } from "@nestjs/common";
import type { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { SlugSchema } from "../modules/module-packages.schemas.ts";
import { CatalogErrors } from "./catalog.errors.ts";
import { CatalogPackageSchema, CatalogSchema } from "./catalog.schemas.ts";

/** installs nothing: a downloaded package goes through the same review and consent as a file (ADR-0085) */
@AdminOnly()
@SessionOnly()
@Controller("modules/catalog")
export class CatalogController {
  constructor(
    private readonly catalog: ModuleCatalog,
    private readonly packages: ModulePackages,
  ) {}

  private async view({
    value: index,
    failed,
  }: CatalogAnswer): Promise<z.output<typeof CatalogSchema>> {
    const head = { enabled: this.catalog.url !== null, failed };
    if (!index) return { ...head, modules: [], pulled: [] };
    const installed = await this.packages.list();
    return {
      ...head,
      modules: catalogEntries(index, installed).map(({ module, installedVersion, state }) => ({
        ...module,
        needs: Object.keys(module.dependencies),
        installedVersion,
        state,
      })),
      pulled: pulledModules(index, installed),
    };
  }

  @Get()
  @Endpoint({
    operationId: "getModuleCatalog",
    summary:
      "Packages of the catalog against what is installed; read again when older than six hours",
    response: CatalogSchema,
  })
  async list(): Promise<z.output<typeof CatalogSchema>> {
    return this.view(await this.catalog.read());
  }

  @Audit({ skip: true })
  @Post("check")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "checkModuleCatalog",
    summary: "Read the catalog again now",
    response: CatalogSchema,
    status: HttpStatus.OK,
  })
  async check(): Promise<z.output<typeof CatalogSchema>> {
    return this.view(await this.catalog.refresh());
  }

  @Get(":slug/package")
  @Endpoint({
    operationId: "downloadCatalogPackage",
    summary: "The package file of a module of the catalog, checked against its sum in the index",
    response: CatalogPackageSchema,
    errors: [CommonErrors.NOT_FOUND, CatalogErrors.MODULE_CATALOG_UNAVAILABLE],
  })
  async download(
    @Param("slug", { schema: SlugSchema }) slug: string,
  ): Promise<z.output<typeof CatalogPackageSchema>> {
    try {
      const found = await this.catalog.download(slug);
      if (!found) throw new AppError(CommonErrors.NOT_FOUND);
      return { archiveBase64: Buffer.from(found).toString("base64") };
    } catch (error: unknown) {
      if (!(error instanceof RemoteFailure)) throw error;
      throw new AppError(CatalogErrors.MODULE_CATALOG_UNAVAILABLE, {
        detail: redact(error.message),
        cause: error,
      });
    }
  }
}
