import type { z } from "zod";
import type { OwnerContext } from "./common.ts";
import type { Localized } from "./entity.ts";

/** Where an automation runs from: the core's clock, or only when the owner asks */
export type AutomationTrigger =
  | {
      /** five cron fields, only daily, weekly and monthly rules are understood */
      cron: string;
      /** `user`: the wall clock of the owner's time zone, the only zone there is */
      timeZone?: "user" | undefined;
    }
  | { manual: true };

export interface AutomationRunContext extends OwnerContext {
  trigger: "schedule" | "manual";
  signal: AbortSignal;
}

/** what the owner sees in the automation settings and what the core runs */
export interface AutomationDefinition<Params extends z.ZodType = z.ZodType> {
  /** unique inside the module, e.g. `weekly-review` */
  key: string;
  title: Localized;
  trigger: AutomationTrigger;
  /** a run gets `params.parse({})`, so the defaults come from the schema */
  params?: Params | undefined;
  /** the run calls a model, so the module needs `permissions.ai` */
  usesAi?: boolean | undefined;
  /** `off`: listed, but paused until the owner turns it on */
  defaultMode?: "on" | "off" | undefined;
  run(args: { params: z.output<Params>; ctx: AutomationRunContext }): Promise<unknown>;
}

const KEY = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;

export function defineAutomation<Params extends z.ZodType = z.ZodType>(
  definition: AutomationDefinition<Params>,
): AutomationDefinition<Params> {
  if (!KEY.test(definition.key)) {
    throw new Error(
      `Automation key ${definition.key} must be lowercase words, like "weekly-review"`,
    );
  }
  if ("cron" in definition.trigger && definition.trigger.cron.trim().split(/\s+/).length !== 5) {
    throw new Error(`Automation ${definition.key}: cron needs five fields`);
  }
  return definition;
}
