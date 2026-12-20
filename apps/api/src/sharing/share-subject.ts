import { quotable, type ShareSubject, type SharedRow } from "@mosaic/core";
import type { ShareCatalog } from "./share-catalog.ts";

const FALLBACK: ShareSubject["kindTitle"] = { ru: "Общие данные", en: "Shared data" };

/** the words of one kind of one module, as the owner of the thing has them */
async function kindTitleOf(
  modules: ShareCatalog,
  ownerId: string,
  space: string,
  kind: string,
): Promise<ShareSubject["kindTitle"]> {
  const kinds = await modules.kinds(ownerId).catch(() => []);
  return kinds.find((item) => item.slug === space && item.kind === kind)?.title ?? FALLBACK;
}

/** what its owner calls a shared thing, asked of the module that keeps it: the core stores no title */
export async function subjectOf(modules: ShareCatalog, grant: SharedRow): Promise<ShareSubject> {
  const kindTitle = await kindTitleOf(modules, grant.ownerId, grant.space, grant.kind);
  const names = await modules
    .describe(grant.space, grant.kind, { userId: grant.ownerId, ids: [grant.resourceId] })
    .catch(() => []);
  // words of another person: trimmed before they stand in a notice or a list
  const title = names.find((name) => name.id === grant.resourceId)?.title;
  return { title: title === undefined ? null : quotable(title), kindTitle };
}
