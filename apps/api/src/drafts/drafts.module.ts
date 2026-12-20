import { Global, Module } from "@nestjs/common";
import { NotificationActionsService } from "../notifications/actions.service.ts";
import { DraftViews } from "./draft-views.service.ts";
import { ModuleDraftsService } from "./drafts.service.ts";
import { ModuleCommandsService } from "./module-commands.service.ts";

@Global()
@Module({
  providers: [DraftViews, ModuleDraftsService, ModuleCommandsService, NotificationActionsService],
  exports: [ModuleDraftsService, ModuleCommandsService, NotificationActionsService],
})
export class ModuleDraftsModule {}
