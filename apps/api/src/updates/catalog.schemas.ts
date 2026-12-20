import { CatalogIndexSchema, CatalogModuleSchema } from "@mosaic/module-pack/catalog";
import { z } from "zod";

const CatalogModuleViewSchema = CatalogModuleSchema.omit({
  engine: true,
  dependencies: true,
  file: true,
  sha256: true,
})
  .extend({
    /** ids of the modules it does not work without */
    needs: z.array(z.string()),
    installedVersion: z.string().nullable(),
    /** incompatible: newer than what is installed, and needs a newer hub */
    state: z.enum(["new", "current", "update", "incompatible"]),
  })
  .meta({ id: "CatalogModule" });

export const CatalogSchema = z
  .object({
    /** false: the server switched the catalog off */
    enabled: z.boolean(),
    /** the last check failed; the list is then older, or empty */
    failed: z.boolean(),
    modules: z.array(CatalogModuleViewSchema),
    /** installed packages the catalog has pulled */
    pulled: CatalogIndexSchema.shape.blocked,
  })
  .meta({ id: "ModuleCatalog" });

export const CatalogPackageSchema = z
  .object({ archiveBase64: z.string() })
  .meta({ id: "CatalogPackage" });
