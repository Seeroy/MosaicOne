import { Audit, CommonErrors, Endpoint, RequestContext, RightsErrors } from "@mosaic/core";
import { Body, Controller, Get, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";
import { Proposed } from "./proposed.ts";
import { DraftErrors } from "./drafts.errors.ts";
import { ModuleDraftsService } from "./drafts.service.ts";
import {
  ModuleCommandListSchema,
  ModuleCommandResultSchema,
  ModuleCommandRunSchema,
} from "./module-commands.schemas.ts";
import { ModuleCommandsService } from "./module-commands.service.ts";

type Result = z.output<typeof ModuleCommandResultSchema>;

@TokenSection("modules")
@Controller("module-commands")
export class ModuleCommandsController {
  constructor(
    private readonly commands: ModuleCommandsService,
    private readonly drafts: ModuleDraftsService,
  ) {}

  @Get()
  @Endpoint({
    operationId: "listModuleCommands",
    summary: "The commands of the modules the account sees",
    response: ModuleCommandListSchema,
  })
  list(): z.output<typeof ModuleCommandListSchema> {
    return { commands: this.commands.list() };
  }

  @Audit({ action: "module.command.run", category: "module", resourceType: "module_command" })
  @Post()
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "runModuleCommand",
    summary: "Run a command of a module, under the write policy of the agent",
    description:
      "As in the bot: a read and a reversible write run at once, every other write and deletion comes back as a card that waits for a decision.",
    status: HttpStatus.OK,
    response: ModuleCommandResultSchema,
    errors: [
      CommonErrors.FORBIDDEN,
      RightsErrors.MODULE_NOT_ALLOWED,
      RightsErrors.MODULE_SWITCHED_OFF,
      DraftErrors.MODULE_INACTIVE,
      DraftErrors.MODULE_ACTION_FAILED,
    ],
  })
  async run(
    @Body({ schema: ModuleCommandRunSchema }) body: z.output<typeof ModuleCommandRunSchema>,
  ): Promise<Result> {
    // what was typed after the command stays out of the journal, it may hold anything
    RequestContext.auditNote({ resourceName: `/${body.command}` });
    const done = await this.commands.run(body.command, body.args.trim());
    if (done.outcome === "unknown") {
      // an ordinary message that began with a slash
      RequestContext.auditNote({ nothing: true });
      return done;
    }
    RequestContext.auditNote({ moduleId: done.slug });
    switch (done.outcome) {
      case "reply":
        return { outcome: "reply", text: done.text };
      case "confirm":
        return { outcome: "confirm", draft: done.draft };
      case "done": {
        // a read tool that prepared a draft, such as a plan of the day, shows it at once
        const proposed = Proposed.safeParse(done.result).data?.draftId;
        const waiting = proposed === undefined ? null : await this.drafts.waitingView(proposed);
        return waiting
          ? { outcome: "confirm", draft: waiting }
          : { outcome: "done", draft: done.draft };
      }
      default:
        return done satisfies never;
    }
  }
}
