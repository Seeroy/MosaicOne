import { AccountRightsSchema } from "@mosaic/core";
import { z } from "zod";

export const RightsProfileSchema = z
  .object({ id: z.uuid(), name: z.string(), rights: AccountRightsSchema })
  .meta({ id: "RightsProfile" });

export const RightsProfileListSchema = z
  .object({
    items: z.array(RightsProfileSchema),
    /** what an account gets when no profile is named: the least there is */
    standard: AccountRightsSchema,
  })
  .meta({ id: "RightsProfileList" });

export const RightsProfileBodySchema = z
  .object({ name: z.string().trim().min(1).max(60), rights: AccountRightsSchema })
  .meta({ id: "RightsProfileBody" });

export const AccountRightsBodySchema = z
  .object({ rights: AccountRightsSchema })
  .meta({ id: "AccountRightsBody" });

const AccountStorageSchema = z
  .object({
    /** every version of every file, the trash included */
    files: z.number().int(),
    memory: z.number().int(),
    /** the tables of modules, counted by the worker once an hour */
    moduleData: z.number().int(),
    /** what modules and pages keep beside their tables */
    moduleState: z.number().int(),
    totalBytes: z.number().int(),
    /** null for the administrator, whose room is that of the installation */
    quotaBytes: z.number().int().nullable(),
  })
  .meta({ id: "AccountStorage" });

export const AccountUsageSchema = z
  .object({
    storage: AccountStorageSchema,
    /** tokens used on the keys of the administrator in the current calendar month */
    sharedSpentTokens: z.number().int(),
    /** jobs on a schedule */
    jobs: z.number().int(),
    /** unfinished background tasks */
    backgroundTasks: z.number().int(),
  })
  .meta({ id: "AccountUsage" });

export const MyRightsSchema = z
  .object({
    administrator: z.boolean(),
    rights: AccountRightsSchema,
    /** what the keys of the administrator cost this account in the current calendar month */
    sharedSpentRub: z.number(),
    usage: AccountUsageSchema,
  })
  .meta({ id: "MyRights" });
