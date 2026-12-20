import type { JsonObject, OwnerContext } from "./common.ts";
import type { Localized } from "./entity.ts";

/** a text to answer with, or a tool of the module to run as the owner under the write policy */
export type CommandResult = { reply: string } | { tool: string; input?: JsonObject | undefined };

/** A command of the Telegram bot. A built-in module gets `/<name>`, any other `/<slug>_<name>` */
export interface CommandDefinition {
  /** lowercase letters and digits */
  name: string;
  description: Localized;
  run(request: {
    /** what was typed after the command, trimmed */
    args: string;
    ctx: OwnerContext;
  }): Promise<CommandResult>;
}
