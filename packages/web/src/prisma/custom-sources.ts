import type { Database } from "@mosaic/core";
import type { CustomSource, CustomSources } from "../types.ts";

/** The owner's feeds; the Prisma client is scoped to the user of the running request, so no filter is needed */
export class PrismaCustomSources implements CustomSources {
  constructor(private readonly prisma: Database) {}

  async list(): Promise<CustomSource[]> {
    const rows = await this.prisma.webSource.findMany({ orderBy: { createdAt: "asc" } });
    return rows.map((row) => ({
      slug: row.slug,
      title: row.title,
      url: row.url,
      enabled: row.enabled,
    }));
  }
}
