import { AdminOnly, Audit, diffChanges, Endpoint, RequestContext } from "@mosaic/core";
import { ModulePackages } from "@mosaic/module-runtime";
import { Controller, Get, HttpCode, HttpStatus, Param, Post } from "@nestjs/common";
import { z } from "zod";
import { SessionOnly, TokenSection } from "../auth/token-scope.ts";
import { StepUp } from "../security/step-up.decorator.ts";
import { InstallRequestErrors } from "./install-requests.errors.ts";
import { ModuleInstallRequests } from "./install-requests.service.ts";
import { ModulePackageErrors } from "./module-packages.errors.ts";
import {
  ModulePackageReviewSchema,
  ModulePackageViewSchema,
  toPackageView,
  toReviewView,
} from "./module-packages.schemas.ts";
import { translated } from "./module-refusals.ts";
import { permissionIds, snapshot, snapshotOf } from "./package-snapshot.ts";
import { settingsReader } from "./settings-reader.ts";

const InstallRequestSchema = z
  .object({
    id: z.uuid(),
    /** agent: a build the assistant made at the owner's request; cli: `bun run module install` on the server */
    source: z.enum(["agent", "cli"]),
    createdAt: z.date(),
    /** after this the request is void and nothing installs */
    expiresAt: z.date(),
    /** what installing it would change, exactly as the upload dialog shows a file */
    review: ModulePackageReviewSchema,
  })
  .meta({ id: "ModuleInstallRequest" });

const InstallRequestListSchema = z
  .object({ requests: z.array(InstallRequestSchema) })
  .meta({ id: "ModuleInstallRequestList" });

const RequestIdSchema = z.uuid();

const ERRORS = [...Object.values(InstallRequestErrors), ...Object.values(ModulePackageErrors)];

/** Installs started by the agent or on the server, waiting for the administrator; Telegram can answer them too */
@AdminOnly()
@TokenSection("settings")
@Controller("modules/install-requests")
export class InstallRequestsController {
  constructor(
    private readonly requests: ModuleInstallRequests,
    private readonly packages: ModulePackages,
  ) {}

  @SessionOnly()
  @Get()
  @Endpoint({
    operationId: "listModuleInstallRequests",
    summary:
      "Installs and updates waiting for the administrator's yes, each with every right it asks for",
    response: InstallRequestListSchema,
  })
  async list(): Promise<z.output<typeof InstallRequestListSchema>> {
    const pending = await translated(() => this.requests.pending());
    return {
      requests: pending.map(({ request, review }) => ({
        id: request.id,
        source: request.source,
        createdAt: request.createdAt,
        expiresAt: request.expiresAt,
        review: toReviewView(review),
      })),
    };
  }

  @StepUp()
  @Audit({ action: "module.install", category: "module", resourceType: "module_package" })
  @SessionOnly()
  @Post(":id/approve")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "approveModuleInstallRequest",
    summary:
      "Install a waiting package: the same yes as the one in Telegram, behind a fresh second factor",
    description:
      "A request answered, withdrawn or past its day is refused with `MODULE_INSTALL_REQUEST_GONE`; one whose installed version changed since with `MODULE_INSTALL_REQUEST_STALE`.",
    response: ModulePackageViewSchema,
    status: HttpStatus.OK,
    errors: ERRORS,
  })
  async approve(
    @Param("id", { schema: RequestIdSchema }) id: string,
  ): Promise<z.output<typeof ModulePackageViewSchema>> {
    const { request, result } = await translated(() => this.requests.approveOnWeb(id));
    const { row, installed } = result;
    RequestContext.auditNote({
      moduleId: row.slug,
      resourceId: row.id,
      resourceName: row.slug,
      changes: diffChanges(
        installed.previous
          ? snapshot({
              ...installed.previous,
              publisherKey: null,
              permissions: permissionIds(installed.previous.manifest),
            })
          : null,
        snapshotOf(row),
      ),
      details: {
        requestId: request.id,
        from: request.source,
        sha256: request.sha256,
        migrations: installed.appliedMigrations,
      },
    });
    return toPackageView(row, await this.packages.grants(row), settingsReader());
  }

  @Audit({ action: "module.install-decline", category: "module", resourceType: "module_package" })
  @SessionOnly()
  @Post(":id/decline")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "declineModuleInstallRequest",
    summary: "Refuse a waiting package; its file is dropped and nothing is installed",
    status: HttpStatus.NO_CONTENT,
    errors: Object.values(InstallRequestErrors),
  })
  async decline(@Param("id", { schema: RequestIdSchema }) id: string): Promise<void> {
    const request = await this.requests.declineOnWeb(id);
    RequestContext.auditNote({
      resourceName: request.moduleId,
      details: { requestId: request.id, from: request.source, version: request.version },
    });
  }
}
