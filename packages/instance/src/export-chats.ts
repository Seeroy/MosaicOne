import { type ArtifactService, MemoryFolder } from "@mosaic/artifacts";
import type { Database } from "@mosaic/core";
import { type ArchiveFiles, json, safeName, text } from "./export-files.ts";

export async function addConversations(files: ArchiveFiles, prisma: Database): Promise<void> {
  const conversations = await prisma.conversation.findMany({
    orderBy: { createdAt: "asc" },
    include: { messages: { orderBy: { id: "asc" } } },
  });
  for (const conversation of conversations) {
    const title = conversation.title ?? conversation.kind;
    const body = conversation.messages
      .map((message, index) => {
        // a line where the main conversation moved to another of its parts
        const before = conversation.messages[index - 1];
        const rule = before && before.partId !== message.partId ? "---\n\n" : "";
        return `${rule}### ${message.role} · ${message.createdAt.toISOString()}\n\n${message.text}`;
      })
      .join("\n\n");
    files[`conversations/${safeName(title)}-${conversation.id.slice(0, 8)}.md`] = text(
      `# ${title}\n\n${body}\n`,
    );
  }
}

export async function addLibrary(
  files: ArchiveFiles,
  prisma: Database,
  artifacts: ArtifactService,
): Promise<void> {
  for (const file of await new MemoryFolder(prisma).files()) {
    files[`memory/${file.path}`] = text(file.content);
  }

  // memory is already there as Markdown, the archive of the library leaves it out
  const artifactIds = (
    await prisma.artifact.findMany({ where: { memoryPath: null }, select: { id: true } })
  ).map((row) => row.id);
  if (artifactIds.length > 0) files["artifacts.zip"] = await artifacts.archive(artifactIds);
}

export async function addProjects(files: ArchiveFiles, prisma: Database): Promise<void> {
  const projects = await prisma.project.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      files: { include: { artifact: { select: { title: true } } } },
      conversations: { select: { id: true, title: true } },
    },
  });
  files["projects.json"] = json(
    projects.map((project) => ({
      title: project.title,
      instruction: project.instruction,
      mode: project.mode,
      model: project.model,
      pinned: project.pinned,
      memoryFile: project.memoryPath,
      tag: project.tag,
      createdAt: project.createdAt,
      deletedAt: project.deletedAt,
      artifacts: project.files.map((file) => ({ id: file.artifactId, title: file.artifact.title })),
      chats: project.conversations,
    })),
  );
}

/** what HTML pages saved and which of them the owner lets read data (ADR-0055) */
export async function addPages(files: ArchiveFiles, prisma: Database): Promise<void> {
  const named = { artifact: { select: { title: true } } } as const;
  files["pages.json"] = json({
    saved: await prisma.pageState.findMany({
      orderBy: [{ artifactId: "asc" }, { scope: "asc" }, { key: "asc" }],
      select: { artifactId: true, scope: true, key: true, value: true, updatedAt: true, ...named },
    }),
    allowed: await prisma.pageGrant.findMany({
      orderBy: { createdAt: "asc" },
      select: { artifactId: true, versionId: true, createdAt: true, ...named },
    }),
  });
}
