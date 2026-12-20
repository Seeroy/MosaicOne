import {
  AdminOnly,
  AppError,
  Audit,
  CommonErrors,
  diffChanges,
  Endpoint,
  type ErrorCode,
  RequestContext,
} from "@mosaic/core";
import { settingsReader } from "./settings-reader.ts";
import { ModulePackages } from "@mosaic/module-runtime";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from "@nestjs/common";
import { z } from "zod";
import { StepUp } from "../security/step-up.decorator.ts";
import { ModulePackageErrors } from "./module-packages.errors.ts";
import { translated } from "./module-refusals.ts";
import { type PackageRow, permissionIds, snapshot, snapshotOf } from "./package-snapshot.ts";
import {
  GrantIdSchema,
  InstallModuleBodySchema,
  ModulePackageListSchema,
  ModulePackageReviewSchema,
  ModulePackageViewSchema,
  ReviewModuleBodySchema,
  SlugSchema,
  toPackageView,
  toReviewView,
  TrustModuleBodySchema,
  TrustModuleResultSchema,
} from "./module-packages.schemas.ts";
import { SessionOnly, TokenSection } from "../auth/token-scope.ts";
import { ModuleTrust } from "./module-trust.service.ts";

type AuditDetails = NonNullable<Parameters<typeof RequestContext.auditNote>[0]["details"]>;

const refuse = (code: ErrorCode): AppError => new AppError(code);

/** dangerous actions need a step-up and a browser session: an API key cannot put code on the hub (spec 11.2) */
@TokenSection("settings")
@Controller("modules/packages")
export class ModulePackagesController {
  constructor(
    private readonly packages: ModulePackages,
    private readonly trustRequests: ModuleTrust,
  ) {}

  private sessionOnly(): void {
    if (RequestContext.current()?.tokenId) throw refuse(CommonErrors.FORBIDDEN);
  }

  private async view(row: PackageRow): Promise<z.output<typeof ModulePackageViewSchema>> {
    return toPackageView(row, await this.packages.grants(row), settingsReader());
  }

  private note(
    row: PackageRow,
    changes: ReturnType<typeof diffChanges>,
    details: AuditDetails,
  ): void {
    RequestContext.auditNote({
      moduleId: row.slug,
      resourceId: row.id,
      resourceName: row.slug,
      changes,
      details,
    });
  }

  @Get()
  @Endpoint({
    operationId: "listModulePackages",
    summary: "Installed packages with trust level, signature, permissions, status and last error",
    response: ModulePackageListSchema,
  })
  async list(): Promise<z.output<typeof ModulePackageListSchema>> {
    // a token limited to some modules learns nothing about the others
    const seen = (await this.packages.list()).filter((row) => RequestContext.seesModule(row.slug));
    return { packages: await Promise.all(seen.map((row) => this.view(row))) };
  }

  @AdminOnly()
  @StepUp()
  @Audit({ action: "module.install", category: "module", resourceType: "module_package" })
  @SessionOnly()
  @Post()
  @Endpoint({
    operationId: "installModulePackage",
    summary: "Install a package from a .mosaicmod file, or update an installed one",
    description:
      "A new package runs isolated; an update keeps the current trust level. A package without a valid signature is refused until `confirmUnsigned` is true, an update that asks for new rights until `confirmPermissions` is true.",
    response: ModulePackageViewSchema,
    status: HttpStatus.CREATED,
    errors: Object.values(ModulePackageErrors),
  })
  async install(
    @Body({ schema: InstallModuleBodySchema }) body: z.output<typeof InstallModuleBodySchema>,
  ): Promise<z.output<typeof ModulePackageViewSchema>> {
    this.sessionOnly();
    const archive = new Uint8Array(Buffer.from(body.archiveBase64, "base64"));
    const { confirmUnsigned, confirmPermissions } = body;
    const { row, installed } = await translated(() =>
      this.packages.install(archive, { confirmUnsigned, confirmPermissions }),
    );
    const before = installed.previous
      ? snapshot({
          ...installed.previous,
          publisherKey: null,
          permissions: permissionIds(installed.previous.manifest),
        })
      : null;
    this.note(row, diffChanges(before, snapshotOf(row)), {
      update: installed.previous !== null,
      confirmedUnsigned: body.confirmUnsigned,
      confirmedPermissions: body.confirmPermissions,
      migrations: installed.appliedMigrations,
    });
    return this.view(row);
  }

  @AdminOnly()
  // a POST for the size of the file, it writes nothing
  @Audit({ skip: true })
  @SessionOnly()
  @Post("review")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "reviewModulePackage",
    summary:
      "What installing a package file would ask of the owner: rights against the installed version, signature and needed modules; nothing is installed",
    response: ModulePackageReviewSchema,
    status: HttpStatus.OK,
    errors: Object.values(ModulePackageErrors),
  })
  async review(
    @Body({ schema: ReviewModuleBodySchema }) body: z.output<typeof ReviewModuleBodySchema>,
  ): Promise<z.output<typeof ModulePackageReviewSchema>> {
    this.sessionOnly();
    const archive = new Uint8Array(Buffer.from(body.archiveBase64, "base64"));
    return toReviewView(await translated(() => this.packages.review(archive)));
  }

  @AdminOnly()
  @Audit({ action: "module.enable", category: "module", resourceType: "module_package" })
  @SessionOnly()
  @Post(":slug/enable")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "enableModulePackage",
    summary: "Switch a package on",
    response: ModulePackageViewSchema,
    status: HttpStatus.OK,
  })
  async enable(
    @Param("slug", { schema: SlugSchema }) slug: string,
  ): Promise<z.output<typeof ModulePackageViewSchema>> {
    return this.switchTo(slug, true);
  }

  @AdminOnly()
  @Audit({ action: "module.disable", category: "module", resourceType: "module_package" })
  @SessionOnly()
  @Post(":slug/disable")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "disableModulePackage",
    summary: "Switch a package off; its data stays",
    response: ModulePackageViewSchema,
    status: HttpStatus.OK,
  })
  async disable(
    @Param("slug", { schema: SlugSchema }) slug: string,
  ): Promise<z.output<typeof ModulePackageViewSchema>> {
    return this.switchTo(slug, false);
  }

  private async switchTo(
    slug: string,
    enabled: boolean,
  ): Promise<z.output<typeof ModulePackageViewSchema>> {
    this.sessionOnly();
    const before = await this.packages.find(slug);
    if (!before) throw refuse(CommonErrors.NOT_FOUND);
    const row = await translated(() => this.packages.setEnabled(slug, enabled));
    this.note(row, diffChanges({ enabled: before.status !== "disabled" }, { enabled }), {});
    return this.view(row);
  }

  @AdminOnly()
  @StepUp()
  @Audit({ action: "module.trust", category: "module", resourceType: "module_package" })
  @SessionOnly()
  @Post(":slug/trust")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "trustModulePackage",
    summary: "Promote an isolated package to trusted: its backend then runs inside the hub",
    description:
      "A package without a valid signature is refused until `confirmUnsigned` is true. With a bot the answer says `confirmation: telegram` and the package changes once the owner confirms there (10 minutes).",
    response: TrustModuleResultSchema,
    status: HttpStatus.OK,
    errors: Object.values(ModulePackageErrors),
  })
  async trust(
    @Param("slug", { schema: SlugSchema }) slug: string,
    @Body({ schema: TrustModuleBodySchema }) body: z.output<typeof TrustModuleBodySchema>,
  ): Promise<z.output<typeof TrustModuleResultSchema>> {
    this.sessionOnly();
    const before = await this.packages.find(slug);
    if (!before) throw refuse(CommonErrors.NOT_FOUND);
    const { row, confirmation } = await translated(() =>
      this.trustRequests.request(slug, body.confirmUnsigned),
    );
    this.note(row, diffChanges({ trust: before.trust }, { trust: row.trust }), {
      signature: row.signature,
      confirmedUnsigned: body.confirmUnsigned,
      confirmation,
    });
    return { ...(await this.view(row)), confirmation };
  }

  @AdminOnly()
  @StepUp()
  @Audit({ action: "module.grant", category: "module", resourceType: "module_package" })
  @SessionOnly()
  @Put(":slug/grants/:grant")
  @Endpoint({
    operationId: "grantModulePermission",
    summary:
      "Allow an isolated package a right it declares: the artifact library or an AI provider",
    description:
      "Takes effect on the next call, without a reinstall. For `aiProvider` the key of every connection of the module's provider is then sent to the hosts the package lists.",
    response: ModulePackageViewSchema,
    status: HttpStatus.OK,
    errors: Object.values(ModulePackageErrors),
  })
  async grant(
    @Param("slug", { schema: SlugSchema }) slug: string,
    @Param("grant", { schema: GrantIdSchema }) grant: z.output<typeof GrantIdSchema>,
  ): Promise<z.output<typeof ModulePackageViewSchema>> {
    this.sessionOnly();
    const row = await translated(() => this.packages.grant(slug, grant));
    const view = await this.view(row);
    this.note(row, diffChanges({ [grant]: false }, { [grant]: true }), {
      grant,
      hosts: view.grants.find((item) => item.id === grant)?.hosts ?? [],
    });
    return view;
  }

  @AdminOnly()
  @Audit({ action: "module.revoke", category: "module", resourceType: "module_package" })
  @SessionOnly()
  @Delete(":slug/grants/:grant")
  @Endpoint({
    operationId: "revokeModulePermission",
    summary: "Take a right back from an isolated package; its very next call is refused",
    response: ModulePackageViewSchema,
    status: HttpStatus.OK,
  })
  async revoke(
    @Param("slug", { schema: SlugSchema }) slug: string,
    @Param("grant", { schema: GrantIdSchema }) grant: z.output<typeof GrantIdSchema>,
  ): Promise<z.output<typeof ModulePackageViewSchema>> {
    this.sessionOnly();
    const { row, held } = await translated(() => this.packages.revoke(slug, grant));
    this.note(row, diffChanges({ [grant]: held }, { [grant]: false }), { grant });
    return this.view(row);
  }

  @AdminOnly()
  @Audit({ action: "module.remove", category: "module", resourceType: "module_package" })
  @SessionOnly()
  @Delete(":slug")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "removeModulePackage",
    summary: "Remove a package and its files; its data in schema mod_<slug> stays",
    status: HttpStatus.NO_CONTENT,
    errors: Object.values(ModulePackageErrors),
  })
  async remove(@Param("slug", { schema: SlugSchema }) slug: string): Promise<void> {
    await this.removeWith(slug, false);
  }

  @AdminOnly()
  @StepUp()
  @Audit({ action: "module.remove-data", category: "module", resourceType: "module_package" })
  @SessionOnly()
  @Delete(":slug/data")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "removeModulePackageWithData",
    summary: "Remove a package, its files and its data: the schema mod_<slug> is dropped",
    status: HttpStatus.NO_CONTENT,
    errors: Object.values(ModulePackageErrors),
  })
  async removeWithData(@Param("slug", { schema: SlugSchema }) slug: string): Promise<void> {
    await this.removeWith(slug, true);
  }

  private async removeWith(slug: string, deleteData: boolean): Promise<void> {
    this.sessionOnly();
    const row = await translated(() => this.packages.remove(slug, { deleteData }));
    this.note(row, diffChanges(snapshotOf(row), null), { deleteData });
  }
}
