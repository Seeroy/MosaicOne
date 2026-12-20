import type { ConfirmationLevel } from "@mosaic/agent";
import type { ThinkingLevel } from "@mosaic/sdk";

const modelOf = (row: { providerId: string | null; model: string | null }) =>
  row.providerId !== null && row.model !== null
    ? { providerId: row.providerId, model: row.model }
    : null;

/** What a query of a conversation has to include for its view */
export const PROJECT_OF_CONVERSATION = {
  project: { select: { id: true, title: true, providerId: true, model: true, deletedAt: true } },
} as const;

export const toConversationView = (row: {
  id: string;
  kind: "main" | "chat" | "job";
  mode: "hub" | "memory" | "clean";
  title: string | null;
  providerId: string | null;
  model: string | null;
  thinking: ThinkingLevel | null;
  webSearch: boolean;
  confirmationLevel: ConfirmationLevel;
  pinnedAt: Date | null;
  archivedAt: Date | null;
  updatedAt: Date;
  project: {
    id: string;
    title: string;
    providerId: string | null;
    model: string | null;
    deletedAt: Date | null;
  } | null;
}) => ({
  id: row.id,
  // job conversations never reach the owner's list, so the view type has no room for them
  kind: row.kind === "main" ? ("main" as const) : ("chat" as const),
  mode: row.mode,
  title: row.title,
  model: modelOf(row),
  thinking: row.thinking,
  webSearch: row.webSearch,
  confirmation: row.confirmationLevel,
  pinned: row.pinnedAt !== null,
  archived: row.archivedAt !== null,
  updatedAt: row.updatedAt,
  // a chat of a deleted project reads as an ordinary one until the project is restored
  project:
    row.project?.deletedAt === null
      ? { id: row.project.id, title: row.project.title, model: modelOf(row.project) }
      : null,
});
