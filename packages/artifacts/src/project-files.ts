import { RequestContext, type Transaction } from "@mosaic/core";

/** the hidden conversation of a background task counts as the chat the task was started in */
export async function attachToProjectOf(
  tx: Transaction,
  conversationId: string,
  artifactIds: readonly string[],
): Promise<void> {
  if (artifactIds.length === 0) return;
  const found = await tx.conversation.findUnique({
    where: { id: conversationId },
    select: {
      project: { select: { id: true, deletedAt: true } },
      workingTask: {
        select: {
          conversation: { select: { project: { select: { id: true, deletedAt: true } } } },
        },
      },
    },
  });
  const project = found?.project ?? found?.workingTask?.conversation.project;
  if (!project || project.deletedAt !== null) return;
  const userId = RequestContext.userId();
  const added = await tx.projectArtifact.createMany({
    data: artifactIds.map((artifactId) => ({ userId, projectId: project.id, artifactId })),
    skipDuplicates: true,
  });
  if (added.count > 0)
    await tx.project.update({ where: { id: project.id }, data: { updatedAt: new Date() } });
}
