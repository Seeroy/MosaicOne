import { AppError, CommonErrors, type Database, isUniqueViolation } from "@mosaic/core";
import { PROJECT_TAG_CHARS, projectTag } from "../project-context.ts";
import { ProjectErrors } from "./errors.ts";
import { projectMemoryPath } from "../project-memory.ts";

const CREATE_ATTEMPTS = 3;

export type ProjectsPrisma = Pick<
  Database,
  "project" | "projectArtifact" | "artifact" | "$transaction"
>;

export interface NewProject {
  title: string;
  instruction: string;
  mode: "hub" | "memory" | "clean";
}

/** What both the API and the tools of the agent do with projects, so they cannot drift apart */
export function createProjectStore(prisma: ProjectsPrisma) {
  /** includes deleted ones: a new project never adopts old text */
  async function takenPaths(userId: string): Promise<Set<string>> {
    const [projects, files] = await Promise.all([
      prisma.project.findMany({ where: { userId }, select: { memoryPath: true } }),
      prisma.artifact.findMany({
        where: { userId, memoryPath: { startsWith: "projects/" } },
        select: { memoryPath: true },
      }),
    ]);
    return new Set([
      ...projects.map((row) => row.memoryPath),
      ...files.flatMap((row) => (row.memoryPath === null ? [] : [row.memoryPath])),
    ]);
  }

  /** records are filed by the tag, so two projects of one tag would share them */
  async function tagTaken(userId: string, tag: string, exceptId?: string): Promise<boolean> {
    if (tag === "") return false;
    const found = await prisma.project.findFirst({
      where: {
        userId,
        tag,
        deletedAt: null,
        ...(exceptId !== undefined && { id: { not: exceptId } }),
      },
      select: { id: true },
    });
    return found !== null;
  }

  async function freeTag(userId: string, wanted: string, exceptId?: string): Promise<string> {
    let tag = wanted;
    for (let n = 2; await tagTaken(userId, tag, exceptId); n += 1) {
      const suffix = `-${n}`;
      tag = `${wanted.slice(0, PROJECT_TAG_CHARS - suffix.length)}${suffix}`;
    }
    return tag;
  }

  async function need(userId: string, projectId: string) {
    const found = await prisma.project.findFirst({
      where: { id: projectId, userId, deletedAt: null },
    });
    if (!found) throw new AppError(CommonErrors.NOT_FOUND, { detail: `No project ${projectId}` });
    return found;
  }

  return {
    need,
    freeTag,

    /** refuses a tag another project has */
    async needFreeTag(userId: string, tag: string, projectId: string): Promise<void> {
      if (await tagTaken(userId, tag, projectId)) {
        throw new AppError(ProjectErrors.PROJECT_TAG_TAKEN, {
          params: { tag },
          detail: `Another project has the tag "${tag}"`,
        });
      }
    },

    async create(userId: string, input: NewProject): Promise<string> {
      for (let attempt = 1; ; attempt += 1) {
        const memoryPath = projectMemoryPath(input.title, await takenPaths(userId));
        try {
          const created = await prisma.project.create({
            data: {
              userId,
              ...input,
              memoryPath,
              tag: await freeTag(userId, projectTag(input.title)),
            },
            select: { id: true },
          });
          return created.id;
        } catch (error: unknown) {
          // two projects of one name at once: the second looks for a free path again
          if (!isUniqueViolation(error) || attempt >= CREATE_ATTEMPTS) throw error;
        }
      }
    },

    /** false: it was deleted already */
    async remove(userId: string, projectId: string): Promise<boolean> {
      const { count } = await prisma.project.updateMany({
        where: { id: projectId, userId, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      return count > 0;
    },

    /** returns the ids that were not in the project before */
    async addFiles(
      userId: string,
      projectId: string,
      artifactIds: readonly string[],
    ): Promise<string[]> {
      await need(userId, projectId);
      const ids = [...new Set(artifactIds)];
      // a memory file, a trashed or a foreign artifact is not there to attach
      const owned = await prisma.artifact.count({
        where: { id: { in: ids }, userId, deletedAt: null, memoryPath: null },
      });
      if (owned !== ids.length) throw new AppError(CommonErrors.NOT_FOUND);
      return prisma.$transaction(async (tx) => {
        const added = await tx.projectArtifact.createManyAndReturn({
          data: ids.map((artifactId) => ({ userId, projectId, artifactId })),
          skipDuplicates: true,
          select: { artifactId: true },
        });
        await tx.project.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
        return added.map((row) => row.artifactId);
      });
    },

    /** detaches; the files stay in the library. Returns the ids that were in the project */
    async removeFiles(
      userId: string,
      projectId: string,
      artifactIds: readonly string[],
    ): Promise<string[]> {
      await need(userId, projectId);
      const where = { userId, projectId, artifactId: { in: [...artifactIds] } };
      const there = await prisma.projectArtifact.findMany({ where, select: { artifactId: true } });
      await prisma.projectArtifact.deleteMany({ where });
      return there.map((row) => row.artifactId);
    },
  };
}

export type ProjectStore = ReturnType<typeof createProjectStore>;
