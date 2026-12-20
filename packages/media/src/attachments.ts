import { type ArtifactKind, type ArtifactService, type ArtifactView } from "@mosaic/artifacts";
import { AppError } from "@mosaic/core";
import { classify, type AttachmentClass } from "./classify.ts";
import { MediaErrors } from "./errors.ts";
import { MAX_ATTACHMENTS_PER_MESSAGE } from "./limits.ts";
import type { AttachmentPart, LoadedAttachment } from "./prepare.ts";

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** The class of a stored attachment, from what its artifact says; the upload decided it from the bytes once */
export function classOfArtifact(artifact: { kind: ArtifactKind; mime: string }): AttachmentClass {
  if (artifact.mime === DOCX_MIME) return "docx";
  if (artifact.mime === XLSX_MIME) return "xlsx";
  if (artifact.mime === "text/csv") return "csv";
  switch (artifact.kind) {
    case "image":
      // an SVG is markup the model reads as text
      return artifact.mime === "image/svg+xml" ? "text" : "image";
    case "pdf":
      return "pdf";
    case "audio":
      return "audio";
    case "document":
    case "html":
    case "code":
    case "table":
    case "diagram":
      return "text";
    case "file":
      return "other";
    default:
      return artifact.kind satisfies never;
  }
}

export const partOf = (artifact: ArtifactView): AttachmentPart => ({
  type: "attachment",
  artifactId: artifact.id,
  name: artifact.title,
  mime: artifact.mime,
  size: artifact.size,
  class: classOfArtifact(artifact),
});

export interface UploadInput {
  fileName: string;
  /** what the sender says it is; the bytes decide */
  mime: string;
  bytes: Uint8Array;
  conversationId?: string | undefined;
  /** where it came from: `web`, `telegram` */
  sourceRef: string;
}

/** every attachment is an artifact (ADR-0016), these calls need the owner's request context */
export class AttachmentService {
  constructor(private readonly artifacts: ArtifactService) {}

  async upload(input: UploadInput): Promise<AttachmentPart> {
    const found = classify(input.bytes, input.mime, input.fileName);
    const created = await this.artifacts.create({
      kind: found.kind,
      title: input.fileName.trim().slice(0, 200) || "attachment",
      content: input.bytes,
      mime: found.mime,
      source: "owner",
      sourceRef: input.sourceRef,
      conversationId: input.conversationId,
      createdBy: "owner",
    });
    return { ...partOf(created), class: found.class };
  }

  /** a foreign or missing id is a 404 */
  async parts(artifactIds: readonly string[]): Promise<AttachmentPart[]> {
    if (artifactIds.length > MAX_ATTACHMENTS_PER_MESSAGE)
      throw new AppError(MediaErrors.TOO_MANY_ATTACHMENTS);
    const unique = [...new Set(artifactIds)];
    return Promise.all(unique.map(async (id) => partOf(await this.artifacts.get(id))));
  }

  /** The files behind the parts; one that has been deleted for good is left out, the message stays readable */
  async load(parts: readonly AttachmentPart[]): Promise<LoadedAttachment[]> {
    const loaded = await Promise.all(
      parts.map(async (part) => {
        try {
          const { bytes } = await this.artifacts.readBytes(part.artifactId);
          return { ...part, bytes };
        } catch (error: unknown) {
          if (error instanceof AppError) return null;
          throw error;
        }
      }),
    );
    return loaded.filter((item) => item !== null);
  }

  /** One attachment by artifact id, for `read_attachment`; null when it is not there */
  async find(artifactId: string): Promise<LoadedAttachment | null> {
    try {
      const { artifact, bytes } = await this.artifacts.readBytes(artifactId);
      return { ...partOf(artifact), bytes };
    } catch (error: unknown) {
      if (error instanceof AppError) return null;
      throw error;
    }
  }
}
