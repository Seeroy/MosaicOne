import type { ArtifactKind, ArtifactService, ArtifactView } from "@mosaic/artifacts";
import type { ModuleArtifact } from "@mosaic/sdk";
import { asOwner } from "./as-owner.ts";
import type { ArtifactsSink } from "./ctx/options.ts";

const refOf = (view: ArtifactView): ModuleArtifact => ({
  id: view.id,
  title: view.title,
  kind: view.kind,
  version: view.version,
});

/** a call runs as the owner it names and only touches what the module made */
export function createArtifactsSink(service: ArtifactService): ArtifactsSink {
  const own = async (slug: string, id: string): Promise<ArtifactView | null> => {
    const view = await service.get(id).catch(() => null);
    return view?.moduleId === slug ? view : null;
  };
  return {
    create: (slug, input) =>
      asOwner(input.userId, async () =>
        refOf(
          await service.create({
            kind: input.kind,
            title: input.title,
            content: input.content,
            mime: input.mime,
            language: input.language,
            tags: input.tags,
            source: "module",
            sourceRef: input.sourceRef,
            moduleId: slug,
            createdBy: `module:${slug}`,
            note: input.note,
          }),
        ),
      ),
    update: (slug, userId, id, change) =>
      asOwner(userId, async () => {
        if (!(await own(slug, id))) throw new Error(`${slug} has no artifact ${id}`);
        return refOf(await service.addVersion(id, { ...change, createdBy: `module:${slug}` }));
      }),
    get: (slug, userId, id) =>
      asOwner(userId, async () => {
        if (!(await own(slug, id))) return null;
        const { artifact, text } = await service.read(id);
        return { ...refOf(artifact), text };
      }),
    list: (slug, userId, filters) =>
      asOwner(userId, async () => {
        const kind: ArtifactKind | undefined = filters?.kind;
        const page = await service.list(
          { moduleId: slug, kind },
          { limit: filters?.limit ?? 50, offset: 0 },
        );
        return page.items.map(refOf);
      }),
  };
}
