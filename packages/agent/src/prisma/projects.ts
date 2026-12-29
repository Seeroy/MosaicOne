import { MemoryFolder } from "@mosaic/artifacts";
import type { Database } from "@mosaic/core";
import { PROJECT_TYPE } from "../links/core-records.ts";
import { createRecordLinks } from "../links/record-links.ts";
import type { LinkableSource } from "../links/source.ts";
import {
  PROJECT_FILES_LISTED,
  PROJECT_MEMORY_CHARS,
  type ProjectDocument,
  type ProjectForPrompt,
  type ProjectSource,
} from "../project-context.ts";
import type { KnowledgeQuery, KnowledgeRecord } from "@mosaic/sdk";

const MAX_DOCUMENTS = 30;

export interface ProjectRow {
  id: string;
  userId: string;
  title: string;
  instruction: string;
  memoryPath: string;
  tag: string;
}

/** What modules keep under a tag; the module manager answers this */
export interface ModuleKnowledge extends LinkableSource {
  knowledge(
    query: KnowledgeQuery,
  ): Promise<Array<{ slug: string; records: readonly KnowledgeRecord[]; total: number }>>;
}

/** The project of one chat, read inside the context of its owner */
export class PrismaProjectSource implements ProjectSource {
  constructor(
    private readonly prisma: Database,
    private readonly project: ProjectRow,
    /** absent where the data of modules is not sent: any mode but the hub */
    private readonly modules?: ModuleKnowledge | undefined,
  ) {}

  async forPrompt({ knowledge }: { knowledge: boolean }): Promise<ProjectForPrompt> {
    const { title, instruction, memoryPath } = this.project;
    if (!knowledge) return { title, instruction };
    const where = this.files();
    const [memory, listed, total, records, linked] = await Promise.all([
      new MemoryFolder(this.prisma).read(memoryPath),
      this.prisma.artifact.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        take: PROJECT_FILES_LISTED,
        select: { id: true, title: true, kind: true },
      }),
      this.prisma.artifact.count({ where }),
      this.records([], PROJECT_FILES_LISTED),
      this.linked(),
    ]);
    return {
      title,
      instruction,
      memory: { path: memoryPath, content: memory?.content.slice(0, PROJECT_MEMORY_CHARS) ?? null },
      files: { listed, total },
      ...(linked.length > 0 && {
        linked: linked.map((item) => ({ type: item.type, id: item.id, title: item.title })),
      }),
      ...(records && {
        records: {
          tag: this.project.tag,
          listed: records
            .flatMap((answer) =>
              answer.records.map((record) => ({
                module: answer.slug,
                id: record.id,
                title: record.title,
              })),
            )
            .slice(0, PROJECT_FILES_LISTED),
          total: records.reduce((sum, answer) => sum + answer.total, 0),
        },
      }),
    };
  }

  /** undefined where records of modules have no part: no modules to ask, or a project without a tag */
  private records(words: readonly string[], limit: number) {
    const { userId, tag } = this.project;
    if (!this.modules || tag === "") return Promise.resolve(undefined);
    return this.modules.knowledge({ userId, tag, words, limit });
  }

  /** the records of modules linked to the project; empty where their data is not sent */
  private async linked() {
    if (!this.modules) return [];
    const { id, userId } = this.project;
    const owner = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { language: true, timezone: true },
    });
    const related = await createRecordLinks(this.prisma, this.modules).related(
      { type: PROJECT_TYPE, id },
      { userId, locale: owner.language, timeZone: owner.timezone },
    );
    return related.flatMap((item) =>
      item.state === "ok"
        ? [
            {
              type: item.ref.type,
              id: item.ref.id,
              title: item.record.title,
              text: item.record.text,
              module: item.kind.slug,
            },
          ]
        : [],
    );
  }

  async documents(stems: readonly string[]): Promise<readonly ProjectDocument[]> {
    const rows = await this.prisma.artifact.findMany({
      where: {
        ...this.files(),
        OR: stems.map((stem) => ({ searchText: { contains: stem, mode: "insensitive" as const } })),
      },
      orderBy: { updatedAt: "desc" },
      take: MAX_DOCUMENTS,
      select: { id: true, title: true, searchText: true },
    });
    const records = (await this.records(stems, MAX_DOCUMENTS)) ?? [];
    const tagged = new Set(
      records.flatMap((answer) => answer.records.map((record) => `${answer.slug} ${record.id}`)),
    );
    // a record both tagged and linked is read once
    const linked = (await this.linked()).filter((item) => !tagged.has(`${item.module} ${item.id}`));
    // the search column is the title and then the text; a binary file has the title alone
    return [
      ...rows.map((row) => ({
        id: row.id,
        title: row.title,
        text: row.searchText.slice(row.title.length + 1),
      })),
      ...records.flatMap((answer) =>
        answer.records.map(({ id, title, text }) => ({ id, title, text, module: answer.slug })),
      ),
      ...linked.flatMap(({ id, title, text, module }) =>
        text === undefined ? [] : [{ id, title, text, module }],
      ),
    ];
  }

  private files() {
    return {
      deletedAt: null,
      memoryPath: null,
      projects: { some: { projectId: this.project.id } },
    };
  }
}
