import { z } from "zod";
import { ModuleDraftViewSchema } from "./drafts.schemas.ts";

const Localized = z.object({ ru: z.string(), en: z.string() });

const ModuleCommandSchema = z
  .object({
    /** what is typed after the slash: `<name>` of a built-in module, `<slug>_<name>` of any other */
    command: z.string(),
    module: z.object({
      slug: z.string(),
      name: Localized,
      tile: z.object({ color: z.string(), icon: z.string() }),
    }),
    description: Localized,
  })
  .meta({ id: "ModuleCommand" });

export const ModuleCommandListSchema = z
  .object({ commands: z.array(ModuleCommandSchema) })
  .meta({ id: "ModuleCommandList" });

export const ModuleCommandRunSchema = z
  .object({
    command: z.string().regex(/^[a-z0-9_]{1,64}$/),
    /** what was typed after the command, empty when nothing was */
    args: z.string().max(2000),
  })
  .meta({ id: "ModuleCommandRun" });

export const ModuleCommandResultSchema = z
  .discriminatedUnion("outcome", [
    /** no module of the account has the command, so the words are an ordinary message */
    z.object({ outcome: z.literal("unknown") }),
    z.object({ outcome: z.literal("reply"), text: z.string() }),
    /** `draft` is the record "Undo" takes back; null when the tool only read */
    z.object({ outcome: z.literal("done"), draft: ModuleDraftViewSchema.nullable() }),
    /** nothing is written until the owner decides on the card */
    z.object({ outcome: z.literal("confirm"), draft: ModuleDraftViewSchema }),
  ])
  .meta({ id: "ModuleCommandResult" });
