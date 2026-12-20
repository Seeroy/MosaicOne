import { AgentErrors } from "@mosaic/agent";
import { Audit, CommonErrors, Endpoint } from "@mosaic/core";
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post } from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";
import { DraftErrors } from "./drafts.errors.ts";
import {
  CreateDraftSchema,
  DraftDecisionSchema,
  ModuleActionResultSchema,
  ModuleActionSchema,
  ModuleDraftListSchema,
  type ModuleDraftView,
  ModuleDraftViewSchema,
  UpdateDraftSchema,
} from "./drafts.schemas.ts";
import { ModuleDraftsService } from "./drafts.service.ts";
import { idParam } from "../http/params.ts";

/** the service writes the audit entry itself with the input, so the route one is skipped (ADR-0027) */
@TokenSection("modules")
@Controller()
export class ModuleDraftsController {
  constructor(private readonly drafts: ModuleDraftsService) {}

  @Get("drafts")
  @Endpoint({
    operationId: "listModuleDrafts",
    summary: "Drafts and confirmations of modules that wait for the owner, newest first",
    response: ModuleDraftListSchema,
  })
  async list(): Promise<z.output<typeof ModuleDraftListSchema>> {
    return { drafts: await this.drafts.list() };
  }

  @Audit({ action: "draft.create", category: "module", resourceType: "module_draft" })
  @Post("drafts")
  @Endpoint({
    operationId: "createModuleDraft",
    summary: "Propose a record of a module's entity; nothing is written until it is saved",
    response: ModuleDraftViewSchema,
    errors: [DraftErrors.MODULE_INACTIVE, CommonErrors.NOT_FOUND],
  })
  create(
    @Body({ schema: CreateDraftSchema }) body: z.output<typeof CreateDraftSchema>,
  ): Promise<ModuleDraftView> {
    return this.drafts.create(body.module, body.entity, body.payload);
  }

  @Audit({ action: "draft.update", category: "module", resourceType: "module_draft" })
  @Patch("drafts/:id")
  @Endpoint({
    operationId: "updateModuleDraft",
    summary: "Change what a draft holds before it is saved",
    response: ModuleDraftViewSchema,
    errors: [DraftErrors.DRAFT_NOT_PENDING, DraftErrors.MODULE_INACTIVE],
  })
  update(
    @Param("id", { schema: idParam }) draftId: string,
    @Body({ schema: UpdateDraftSchema }) body: z.output<typeof UpdateDraftSchema>,
  ): Promise<ModuleDraftView> {
    return this.drafts.update(draftId, body.payload);
  }

  @Audit({ skip: true })
  @Post("drafts/:id/decision")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "decideModuleDraft",
    summary: "Save a draft or confirm a write, or decline it",
    status: HttpStatus.OK,
    response: ModuleDraftViewSchema,
    errors: [
      DraftErrors.DRAFT_NOT_PENDING,
      DraftErrors.MODULE_INACTIVE,
      DraftErrors.MODULE_ACTION_FAILED,
    ],
  })
  decide(
    @Param("id", { schema: idParam }) draftId: string,
    @Body({ schema: DraftDecisionSchema }) body: z.output<typeof DraftDecisionSchema>,
  ): Promise<ModuleDraftView> {
    return this.drafts.decide(draftId, body.approve);
  }

  @Audit({ skip: true })
  @Post("drafts/:id/undo")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "undoModuleDraft",
    summary: "Undo a reversible write of a module screen inside its ten-minute window",
    status: HttpStatus.OK,
    response: ModuleDraftViewSchema,
    errors: [
      AgentErrors.TOOL_CALL_NOT_UNDOABLE,
      DraftErrors.MODULE_INACTIVE,
      DraftErrors.MODULE_ACTION_FAILED,
    ],
  })
  undo(@Param("id", { schema: idParam }) draftId: string): Promise<ModuleDraftView> {
    return this.drafts.undo(draftId);
  }

  @Audit({ skip: true })
  @Post("module-actions")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "runModuleAction",
    summary: "Press a button of a module's screen, under the write policy of the agent",
    description:
      "A read and a reversible write run at once, every other write and deletion comes back as a card that waits for a decision.",
    status: HttpStatus.OK,
    response: ModuleActionResultSchema,
    errors: [DraftErrors.MODULE_INACTIVE, DraftErrors.MODULE_ACTION_FAILED],
  })
  run(
    @Body({ schema: ModuleActionSchema }) body: z.output<typeof ModuleActionSchema>,
  ): Promise<z.output<typeof ModuleActionResultSchema>> {
    return this.drafts.run(body.module, body.tool, body.input);
  }
}
