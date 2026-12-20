import {
  AdminOnly,
  AppError,
  Audit,
  CommonErrors,
  diffChanges,
  Endpoint,
  RequestContext,
} from "@mosaic/core";
import { settingsReader } from "./settings-reader.ts";
import { ModulePackages, manifestOf, reviewPermissions } from "@mosaic/module-runtime";
import { type BuiltDraft, ModuleDrafts } from "@mosaic/studio";
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from "@nestjs/common";
import { z } from "zod";
import { SessionOnly, TokenSection } from "../auth/token-scope.ts";
import { StepUp } from "../security/step-up.decorator.ts";
import { ModulePackageErrors } from "./module-packages.errors.ts";
import { ModulePackageViewSchema, toPackageView } from "./module-packages.schemas.ts";
import { translated } from "./module-refusals.ts";
import { snapshotOf } from "./package-snapshot.ts";
import {
  DraftNameSchema,
  InstallDraftBodySchema,
  ModuleDraftFilesSchema,
  ModuleDraftListSchema,
  ModuleDraftViewSchema,
} from "./studio.schemas.ts";

/** the agent only drafts and builds, installing is here behind a step-up and a browser session (ADR-0046) */
@AdminOnly()
@TokenSection("settings")
@Controller("studio/modules")
export class StudioController {
  constructor(
    private readonly drafts: ModuleDrafts,
    private readonly packages: ModulePackages,
  ) {}

  private owner(): string {
    // sources are code that will run: a token with a key has no business reading or installing them
    if (RequestContext.current()?.tokenId) throw new AppError(CommonErrors.FORBIDDEN);
    return RequestContext.userId();
  }

  private async built(userId: string, name: string): Promise<BuiltDraft> {
    const draft = await this.drafts.built(userId, name);
    if (!draft) throw new AppError(CommonErrors.NOT_FOUND);
    return draft;
  }

  private async view(
    name: string,
    { contents }: BuiltDraft,
  ): Promise<z.output<typeof ModuleDraftViewSchema>> {
    const { manifest, sha256 } = contents;
    const row = await this.packages.find(manifest.slug);
    return {
      name,
      moduleId: manifest.id,
      slug: manifest.slug,
      title: manifest.name,
      description: manifest.description,
      version: manifest.version,
      sha256,
      installedVersion: row?.version ?? null,
      current: row?.sha256 === sha256,
      ...reviewPermissions(manifest, row ? manifestOf(row) : undefined),
    };
  }

  @SessionOnly()
  @Get()
  @Endpoint({
    operationId: "listModuleSources",
    summary: "Modules the agent wrote and built, with the rights each build asks for",
    response: ModuleDraftListSchema,
  })
  async list(): Promise<z.output<typeof ModuleDraftListSchema>> {
    const userId = this.owner();
    const drafts = [];
    for (const name of await this.drafts.names(userId)) {
      const built = await this.drafts.built(userId, name);
      if (built) drafts.push(await this.view(name, built));
    }
    return { drafts };
  }

  @SessionOnly()
  @Get(":name/files")
  @Endpoint({
    operationId: "getModuleSourceFiles",
    summary: "The sources of a module the agent wrote, to be read before installing",
    response: ModuleDraftFilesSchema,
  })
  async files(
    @Param("name", { schema: DraftNameSchema }) name: string,
  ): Promise<z.output<typeof ModuleDraftFilesSchema>> {
    const userId = this.owner();
    const files = [];
    for (const path of await this.drafts.files(userId, name)) {
      const content = await this.drafts.read(userId, name, path);
      if (content !== undefined) files.push({ path, content });
    }
    return { files };
  }

  @StepUp()
  @Audit({ action: "module.install", category: "module", resourceType: "module_package" })
  @SessionOnly()
  @Post(":name/install")
  @Endpoint({
    operationId: "installModuleSource",
    summary: "Install the build of a module the agent wrote; it always runs isolated",
    description:
      "`sha256` is the build the owner reviewed: when the draft was built again since, the answer is a conflict.",
    response: ModulePackageViewSchema,
    status: HttpStatus.CREATED,
    errors: Object.values(ModulePackageErrors),
  })
  async install(
    @Param("name", { schema: DraftNameSchema }) name: string,
    @Body({ schema: InstallDraftBodySchema }) body: z.output<typeof InstallDraftBodySchema>,
  ): Promise<z.output<typeof ModulePackageViewSchema>> {
    const userId = this.owner();
    const draft = await this.built(userId, name);
    if (draft.contents.sha256 !== body.sha256) {
      throw new AppError(ModulePackageErrors.MODULE_BUILD_CHANGED);
    }
    const before = await this.packages.find(draft.contents.manifest.slug);
    // unsigned by nature, and never trusted: new code of the agent starts isolated even over a promoted version
    const { row, installed } = await translated(() =>
      // the dialog showed the added rights of this very build, `sha256` binds the click to it
      this.packages.install(
        draft.archive,
        { confirmUnsigned: true, confirmPermissions: true },
        "isolated",
      ),
    );
    await this.drafts.markInstalled(userId, name, draft.archive);
    RequestContext.auditNote({
      moduleId: row.slug,
      resourceId: row.id,
      resourceName: row.slug,
      changes: diffChanges(before && snapshotOf(before), snapshotOf(row)),
      details: { source: "agent", sha256: body.sha256, migrations: installed.appliedMigrations },
    });
    return toPackageView(row, await this.packages.grants(row), settingsReader());
  }

  @Audit({ action: "module.draft-discard", category: "module", resourceType: "module_draft" })
  @SessionOnly()
  @Delete(":name")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "discardModuleSource",
    summary: "Delete the sources and builds of a module the agent wrote; an installed one stays",
    status: HttpStatus.NO_CONTENT,
  })
  async discard(@Param("name", { schema: DraftNameSchema }) name: string): Promise<void> {
    const userId = this.owner();
    await this.drafts.discard(userId, name);
    RequestContext.auditNote({ resourceName: name });
  }
}
