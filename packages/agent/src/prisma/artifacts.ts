import { AppError } from "@mosaic/core";
import {
  type ArtifactKind,
  type ArtifactOrigins,
  type ArtifactService,
  type ArtifactView,
} from "@mosaic/artifacts";
import type { ArtifactFound, ArtifactRef, ArtifactSearchOptions, ArtifactStore } from "../ports.ts";

const refOf = (view: ArtifactView): ArtifactRef => ({
  id: view.id,
  title: view.title,
  kind: view.kind,
  version: view.version,
});

export interface ArtifactOrigin {
  /** the run on whose behalf the agent writes; recorded as the source of each version */
  runId: string;
  conversationId?: string | undefined;
  /** the project of the chat, which narrows the search to its files */
  projectId?: string | undefined;
  /** places whose files are not to be read, for a question to the search */
  without?: ArtifactOrigins | undefined;
}

/** The agent's view of the library: everything it makes is marked as made by the agent and linked to its chat */
export class PrismaArtifacts implements ArtifactStore {
  constructor(
    private readonly service: ArtifactService,
    private readonly origin: ArtifactOrigin,
  ) {}

  private get actor(): string {
    return `agent:run:${this.origin.runId}`;
  }

  async create(input: {
    kind: ArtifactKind;
    title: string;
    content: string;
    language?: string | undefined;
  }): Promise<ArtifactRef> {
    return refOf(
      await this.service.create({
        ...input,
        source: "agent",
        sourceRef: `run:${this.origin.runId}`,
        conversationId: this.origin.conversationId,
        createdBy: this.actor,
      }),
    );
  }

  async update(
    id: string,
    input: { content: string; title?: string | undefined; note?: string | undefined },
  ): Promise<ArtifactRef> {
    return refOf(await this.service.addVersion(id, { ...input, createdBy: this.actor }));
  }

  async read(id: string, version?: number) {
    const { without } = this.origin;
    if (without) {
      const kept = await this.service.list({ id, without }, { limit: 1, offset: 0 });
      if (kept.total === 0) return null;
    }
    try {
      const { artifact, text } = await this.service.read(id, version);
      return { ref: refOf(artifact), text, mime: artifact.mime, size: artifact.size };
    } catch (error: unknown) {
      // a foreign id is simply not there for the model
      if (error instanceof AppError) return null;
      throw error;
    }
  }

  async search(query: string, options: ArtifactSearchOptions): Promise<ArtifactFound[]> {
    const page = await this.service.list(
      {
        q: query,
        kind: options.kind,
        tag: options.tag,
        createdFrom: options.addedFrom,
        createdTo: options.addedBefore,
        projectId: options.wholeLibrary ? undefined : this.origin.projectId,
      },
      { limit: options.limit, offset: 0 },
    );
    return page.items.map((item) => ({
      ...refOf(item),
      snippet: item.snippet,
      tags: item.tags,
      addedAt: item.createdAt.toISOString(),
    }));
  }

  async labels(id: string): Promise<{ title: string; tags: string[] } | null> {
    try {
      const { title, tags } = await this.service.get(id);
      return { title, tags };
    } catch (error: unknown) {
      if (error instanceof AppError) return null;
      throw error;
    }
  }

  async label(
    id: string,
    patch: { title?: string | undefined; tags?: readonly string[] | undefined },
  ): Promise<void> {
    await this.service.update(id, patch);
  }

  async restoreVersion(id: string, version: number): Promise<ArtifactRef> {
    return refOf(await this.service.restoreVersion(id, version, this.actor));
  }

  async trash(id: string): Promise<void> {
    await this.service.trash([id]);
  }
}
