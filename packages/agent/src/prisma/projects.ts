import { MemoryFolder } from "@mosaic/artifacts";
import type { Database } from "@mosaic/core";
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
export interface ModuleKnowledge {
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
    const [memory, listed, total, records] = await Promise.all([
      new MemoryFolder(this.prisma).read(memoryPath),
      this.prisma.artifact.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        take: PROJECT_FILES_LISTED,
        select: { id: true, title: true, kind: true },
      }),
      this.prisma.artifact.count({ where }),
      this.records([], PROJECT_FILES_LISTED),
    ]);
    return {
      title,
      instruction,
      memory: { path: memoryPath, content: memory?.content.slice(0, PROJECT_MEMORY_CHARS) ?? null },
      files: { listed, total },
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
