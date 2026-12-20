import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const MediaErrors = defineErrorCodes({
  ATTACHMENT_TOO_LARGE: {
    status: HttpStatus.PAYLOAD_TOO_LARGE,
    title: "The attachment is larger than the limit",
  },
  ATTACHMENT_TYPE_NOT_ALLOWED: {
    status: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    title: "This kind of file cannot be attached",
  },
  ATTACHMENT_UNREADABLE: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    title: "The attached file could not be read",
  },
  TOO_MANY_ATTACHMENTS: {
    status: HttpStatus.BAD_REQUEST,
    title: "Too many attachments in one message",
  },
});
