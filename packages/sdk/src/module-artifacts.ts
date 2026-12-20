export type ArtifactKindName =
  | "document"
  | "html"
  | "code"
  | "table"
  | "diagram"
  | "image"
  | "audio"
  | "pdf"
  | "file";

export interface ModuleArtifactInput {
  userId: string;
  kind: ArtifactKindName;
  title: string;
  /** text for a text kind, bytes for an image, a PDF or any file */
  content: string | Uint8Array;
  /** defaults to the usual type of the kind */
  mime?: string | undefined;
  /** for `code`, e.g. "ts" */
  language?: string | undefined;
  tags?: readonly string[] | undefined;
  /** an id the module understands, shown with the artifact as where it came from */
  sourceRef?: string | undefined;
  note?: string | undefined;
}

export interface ModuleArtifact {
  id: string;
  title: string;
  kind: ArtifactKindName;
  /** the latest version, 1 for a new one */
  version: number;
}
