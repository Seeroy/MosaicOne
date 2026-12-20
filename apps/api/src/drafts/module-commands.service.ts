import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  isProblem,
  redact,
  RequestContext,
} from "@mosaic/core";
import { type ModuleContribution, ModuleManager } from "@mosaic/module-runtime";
import { takenByCore } from "@mosaic/telegram";
import { Injectable, Logger } from "@nestjs/common";
import { currentToolContext } from "../auth/tool-context.ts";
import { DraftErrors } from "./drafts.errors.ts";
import type { ModuleDraftView } from "./drafts.schemas.ts";
import { ModuleDraftsService } from "./drafts.service.ts";

export interface ListedCommand {
  command: string;
  module: Pick<ModuleContribution, "slug" | "name" | "tile">;
  description: ModuleContribution["commands"][number]["description"];
}

export type CommandOutcome =
  | { outcome: "unknown" }
  | { outcome: "reply"; slug: string; text: string }
  | { outcome: "done"; slug: string; result: unknown; draft: ModuleDraftView | null }
  | { outcome: "confirm"; slug: string; draft: ModuleDraftView };

/** The module only says what the owner meant, writes go through the usual write policy */
@Injectable()
export class ModuleCommandsService {
  private readonly logger = new Logger(ModuleCommandsService.name);

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
    private readonly drafts: ModuleDraftsService,
  ) {}

  /** the commands of the modules the caller sees, in slug order, without those the core keeps */
  list(): ListedCommand[] {
    const taken = new Set<string>();
    return this.visible().flatMap(({ slug, name, tile, commands }) =>
      commands.flatMap(({ command, description }) => {
        if (takenByCore(command) || taken.has(command)) return [];
        taken.add(command);
        return [{ command, description, module: { slug, name, tile } }];
      }),
    );
  }

  /** runs for the account in context; throws why a package does nothing for it */
  async run(command: string, args: string): Promise<CommandOutcome> {
    if (takenByCore(command)) return { outcome: "unknown" };
    const context = await currentToolContext(this.prisma);
    if (!this.has(command)) {
      // a command of a hidden package says why, instead of passing for ordinary words
      const owner = this.modules.commandOwner(command);
      if (owner !== null) await this.modules.admitted(context.userId, owner);
      return { outcome: "unknown" };
    }
    const found = await this.modules.runCommand(command, args, context).catch((error: unknown) => {
      if (isProblem(error)) throw error;
      const detail = redact(error instanceof Error ? error.message : String(error));
      this.logger.warn(`command /${command} failed: ${detail}`);
      throw new AppError(DraftErrors.MODULE_ACTION_FAILED, { detail, cause: error });
    });
    if (!found) return { outcome: "unknown" };
    const { slug, result } = found;
    if ("reply" in result) return { outcome: "reply", slug, text: result.reply };
    // a command runs only the tools of its own module
    if (!result.tool.startsWith(`${slug}.`)) throw new AppError(CommonErrors.FORBIDDEN);
    const done = await this.drafts.run(slug, result.tool, result.input ?? {});
    if (done.outcome === "done")
      return { outcome: "done", slug, result: done.result, draft: done.draft };
    if (!done.draft) throw new AppError(CommonErrors.NOT_FOUND);
    return { outcome: "confirm", slug, draft: done.draft };
  }

  private visible(): ModuleContribution[] {
    // a token may be limited to some modules, on top of what is hidden from the account
    return this.modules.contributions().filter(({ slug }) => RequestContext.seesModule(slug));
  }

  private has(command: string): boolean {
    return this.visible().some((module) =>
      module.commands.some((candidate) => candidate.command === command),
    );
  }
}
