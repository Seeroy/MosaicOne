import { z } from "zod";
import {
  EntityLinkSchema,
  ScreenSchema,
  SlotContributionSchema,
  TourStepSchema,
} from "./manifest-contributes.ts";
import { Localized, Slug } from "./manifest-fields.ts";
import { PermissionsSchema } from "./manifest-permissions.ts";
import { SettingSchema } from "./manifest-settings.ts";
import { ShareDeclarationSchema } from "./manifest-shares.ts";
import { ModuleErrorsSchema } from "./module-errors.ts";

const Semver = z.string().regex(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/, "must be semver");
// reverse-domain; the mosaic. prefix is reserved for first-party packages
const ModuleId = z.string().regex(/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/, "reverse-domain id");

export const ManifestObject = z.object({
  manifestVersion: z.literal(1),
  id: ModuleId,
  slug: Slug,
  name: Localized,
  version: Semver,
  description: Localized,
  /** beginnings of words of a message that load the tools of the module before the model is asked, any language */
  keywords: z.array(z.string().trim().min(3).max(30)).max(40).default([]),
  author: z.object({ name: z.string().min(1) }),
  license: z.string().min(1),
  tile: z.object({ color: z.string().min(1), icon: z.string().min(1) }),
  engines: z.object({ mosaic: z.string().min(1) }),
  dependencies: z.record(ModuleId, z.string()).default({}),
  /** modules this one calls when they are there and works without (ADR-0040) */
  optionalDependencies: z.record(ModuleId, z.string()).default({}),
  permissions: PermissionsSchema,
  backend: z.object({ entry: z.string().min(1) }),
  frontend: z
    .object({
      /** the bundle; a front made of views only has none */
      entry: z.string().min(1).optional(),
      contributes: z
        .object({
          screens: z.array(ScreenSchema).default([]),
          slots: z.array(SlotContributionSchema).default([]),
          entityLinks: z.array(EntityLinkSchema).default([]),
          tour: TourStepSchema.optional(),
        })
        .prefault({}),
    })
    .optional(),
  exports: z.array(z.string()).default([]),
  /** what of the module one account may share with another, shown with the rights at installation (ADR-0079) */
  shares: z.array(ShareDeclarationSchema).max(10).default([]),
  events: z.object({ publishes: z.array(z.string()).default([]) }).prefault({}),
  settingsSchema: z.array(SettingSchema).default([]),
  /** themes the package brings; the hub checks the tokens and the owner adds the ones they like (ADR-0041) */
  themes: z
    .array(
      z.object({
        id: Slug,
        name: Localized,
        tokens: z.record(z.string(), z.json()),
      }),
    )
    .max(20)
    .default([]),
  skill: z.string().optional(),
  faq: z.string().optional(),
  /** refusals the module throws as `ModuleError`, translated in `errors` of its locales */
  errors: ModuleErrorsSchema.default({}),
});
