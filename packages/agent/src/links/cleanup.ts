import { type Database, runAsSystem } from "@mosaic/core";

/** with the data of a module go the links of its records, whoever's they are */
export async function removeModuleLinks(
  prisma: Pick<Database, "recordLink">,
  moduleId: string,
): Promise<void> {
  const own = { startsWith: `${moduleId}/` };
  await runAsSystem(() =>
    prisma.recordLink.deleteMany({ where: { OR: [{ aType: own }, { bType: own }] } }),
  );
}
