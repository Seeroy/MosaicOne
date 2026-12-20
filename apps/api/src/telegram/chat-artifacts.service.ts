import { type ArtifactKind, ArtifactService, exportDocument } from "@mosaic/artifacts";
import { AppError, CommonErrors } from "@mosaic/core";
import type { ChatArtifact } from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";
import { TelegramErrors } from "./telegram.errors.ts";

/** the most the Bot API takes from a bot */
const UPLOAD_BYTES = 50 * 1024 * 1024;

type Shape = Extract<ChatArtifact, { kind: "ready" }>["shape"];

function shapeOf(kind: ArtifactKind, mime: string): Shape {
  if (kind === "html" || kind === "diagram") return "page";
  return kind === "image" && mime !== "image/svg+xml" ? "image" : "file";
}

/** An artifact as the file the chat sends, the bytes go through the bot and no link is made (ADR-0016) */
@Injectable()
export class ChatArtifacts {
  constructor(private readonly artifacts: ArtifactService) {}

  /** call inside the owner's context */
  async file(artifactId: string): Promise<ChatArtifact> {
    try {
      const source = await this.artifacts.readBytes(artifactId);
      const { id, kind, title, mime } = source.artifact;
      const file =
        kind === "document"
          ? await this.document(source)
          : { fileName: source.fileName, mime, bytes: source.bytes };
      if (file.bytes.byteLength > UPLOAD_BYTES)
        return { kind: "failed", id, code: TelegramErrors.TELEGRAM_FILE_TOO_LARGE };
      return { kind: "ready", id, title, shape: shapeOf(kind, mime), file };
    } catch (error: unknown) {
      if (!(error instanceof AppError)) throw error;
      if (error.code === CommonErrors.NOT_FOUND) return { kind: "gone" };
      return { kind: "failed", id: artifactId, code: error.code };
    }
  }

  /** a document reads on a phone as a PDF, one that cannot be laid out goes as it is */
  private async document(source: Awaited<ReturnType<ArtifactService["readBytes"]>>) {
    try {
      return await exportDocument(source, "pdf");
    } catch (error: unknown) {
      if (!(error instanceof AppError)) throw error;
      return { fileName: source.fileName, mime: source.artifact.mime, bytes: source.bytes };
    }
  }
}
