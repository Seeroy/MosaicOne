import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const ArtifactErrors = defineErrorCodes({
  ARTIFACT_TOO_LARGE: {
    status: HttpStatus.PAYLOAD_TOO_LARGE,
    title: "The file is larger than an artifact may be",
  },
  ARTIFACT_QUOTA_EXCEEDED: {
    status: HttpStatus.INSUFFICIENT_STORAGE,
    title: "The artifact storage is full",
  },
  ARTIFACT_NOT_TEXT: {
    status: HttpStatus.CONFLICT,
    title: "This artifact is a file without editable text",
  },
  ARTIFACT_NOT_DOCUMENT: {
    status: HttpStatus.CONFLICT,
    title: "Only a document is exported to Word or PDF",
  },
  ARTIFACT_EXPORT_TOO_LARGE: {
    status: HttpStatus.PAYLOAD_TOO_LARGE,
    title: "The document is too long to export",
  },
  ARTIFACT_STORAGE_UNAVAILABLE: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    title: "The file storage does not answer",
  },
  ARTIFACT_STORAGE_REJECTED: {
    status: HttpStatus.BAD_GATEWAY,
    title: "The file storage refused the request",
  },
});

/** what any request that touches the bytes may answer */
export const STORAGE_ERRORS = [
  ArtifactErrors.ARTIFACT_STORAGE_UNAVAILABLE,
  ArtifactErrors.ARTIFACT_STORAGE_REJECTED,
] as const;

export const FontErrors = defineErrorCodes({
  FONT_SOURCE_UNAVAILABLE: {
    status: HttpStatus.BAD_GATEWAY,
    title: "The font source did not answer",
  },
  FONT_NOT_SUITABLE: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    title: "There is no such font with Cyrillic",
  },
});
