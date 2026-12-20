import { z } from "zod";
import { PermissionSchema, ReviewedPermissionSchema } from "./module-packages.schemas.ts";

const Localized = z.object({ ru: z.string(), en: z.string() });

export const DraftNameSchema = z.string().regex(/^[a-z][a-z0-9-]{1,24}$/);

export const ModuleDraftViewSchema = z
  .object({
    name: z.string(),
    moduleId: z.string(),
    slug: z.string(),
    title: Localized,
    description: Localized,
    version: z.string(),
    /** identifies this exact build; installing names it, so nothing built later slips in under the same click */
    sha256: z.string(),
    /** the version running now, null when the module is not installed */
    installedVersion: z.string().nullable(),
    /** this build is the installed one */
    current: z.boolean(),
    permissions: z.array(ReviewedPermissionSchema),
    removed: z.array(PermissionSchema),
    /** the package carries React screens, which run in the owner's browser session */
    ownScreens: z.boolean(),
  })
  .meta({ id: "ModuleSource" });

export const ModuleDraftListSchema = z
  .object({ drafts: z.array(ModuleDraftViewSchema) })
  .meta({ id: "ModuleSourceList" });

export const ModuleDraftFilesSchema = z
  .object({ files: z.array(z.object({ path: z.string(), content: z.string() })) })
  .meta({ id: "ModuleSourceFiles" });

export const InstallDraftBodySchema = z
  .object({ sha256: z.string().length(64) })
  .meta({ id: "InstallModuleSource" });
